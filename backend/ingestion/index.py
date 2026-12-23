"""Run explicitly with python -m ingestion.index from backend."""

import asyncio
from itertools import batched
from urllib.parse import urlsplit
from urllib.robotparser import RobotFileParser

import httpx
from lxml import html

from app.catalog import SOURCES, chunk
from app.providers import DIMENSIONS, Cloud
from ingestion.quota import BATCH_PAUSE, embed_batch

AGENT = "TechLearnIndexer"
LIMIT = 1600


def extract(source, page):
    doc = html.fromstring(page)
    roots = doc.xpath(
        '//main|//article|//*[@role="main" or @id="main" or @id="content" or @class="sect1"]'
    )
    if not roots:
        raise ValueError(f"Unknown page structure for {source['url']}")
    root = roots[0]
    for element in root.xpath(
        ".//nav|.//script|.//aside|.//style|.//footer|.//a[@class='headerlink']"
    ):
        element.drop_tree()
    title = source["title"]
    buffer = ""
    for node in root.xpath(
        ".//h1|.//h2|.//h3|.//h4|.//p[not(ancestor::pre)]|.//pre|.//dt"
    ):
        text = node.text_content().strip()
        if node.tag != "pre":
            text = " ".join(text.split())
        if not text:
            continue
        heading = node.tag.startswith("h")
        if buffer and (heading or len(buffer) + len(text) + 2 > LIMIT):
            yield chunk(source, title, buffer)
            buffer = ""
        if heading:
            title = f"{source['title']} · {text[:160]}"
            continue
        while len(text) > LIMIT:
            end = text.rfind(" ", LIMIT // 2, LIMIT)
            if end == -1:
                end = LIMIT
            yield chunk(source, title, text[:end])
            text = text[end:].lstrip()
        buffer = f"{buffer}\n\n{text}".strip()
    if buffer:
        yield chunk(source, title, buffer)


async def collect(client, sources=SOURCES):
    policies, unique = {}, {}
    for source in sources:
        url = source["url"]
        host = urlsplit(url).netloc
        if host not in policies:
            policy = RobotFileParser()
            response = await client.get(f"https://{host}/robots.txt")
            policy.parse(
                []
                if response.status_code == 404
                else response.raise_for_status().text.splitlines()
            )
            policies[host] = policy
        policy = policies[host]
        if not policy.can_fetch(AGENT, url):
            raise ValueError(f"Robots policy disallows {url}")
        rate = policy.request_rate(AGENT)
        await asyncio.sleep(
            max(1, policy.crawl_delay(AGENT) or 0, rate.seconds if rate else 0)
        )
        page = (await client.get(url)).raise_for_status()
        rows = list(extract(source, page.content.decode("utf8")))
        if not rows:
            raise ValueError(f"No sections found in {url}")
        for row in rows:
            unique.setdefault((row["technology"], row["content_hash"]), row)
        print(url, len(rows))
    return list(unique.values())


async def ensure_collection(cloud):
    try:
        info = await cloud.qdrant("GET")
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code != 404:
            raise
        await cloud.qdrant(
            "PUT", "", {"vectors": {"size": DIMENSIONS, "distance": "Cosine"}}
        )
    else:
        params = info["config"]["params"]["vectors"]
        if params["size"] != DIMENSIONS or params["distance"] != "Cosine":
            raise ValueError(
                "Use a fresh collection for the new embedding configuration"
            )
    await cloud.qdrant(
        "PUT",
        "/index?wait=true",
        {"field_name": "technology", "field_schema": "keyword"},
    )


async def index(cloud, rows):
    written = 0
    skipped = 0
    for batch in batched(rows, 16):
        stored = await cloud.qdrant(
            "POST",
            "/points",
            {
                "ids": [r["chunk_id"] for r in batch],
                "with_payload": False,
                "with_vector": False,
            },
        )
        existing = {r["id"] for r in stored}
        skipped += len(existing)
        pending = [r for r in batch if r["chunk_id"] not in existing]
        if not pending:
            continue
        if written:
            await asyncio.sleep(BATCH_PAUSE)
        elif skipped:
            print(f"Resuming after {skipped} existing points.", flush=True)
        vectors = await embed_batch(
            cloud, [f"title: {r['title']} | text: {r['text']}" for r in pending]
        )
        points = [
            {"id": r["chunk_id"], "vector": v, "payload": r}
            for r, v in zip(pending, vectors, strict=True)
        ]
        await cloud.qdrant("PUT", "/points?wait=true", {"points": points})
        written += len(points)
        print(f"Indexed {written + skipped}/{len(rows)} ({written} new)", flush=True)
    return written


async def main():
    async with httpx.AsyncClient(timeout=30, headers={"User-Agent": AGENT}) as client:
        cloud = Cloud(client)
        rows = await collect(client)
        await ensure_collection(cloud)
        print("New points:", await index(cloud, rows))


if __name__ == "__main__":
    asyncio.run(main())
