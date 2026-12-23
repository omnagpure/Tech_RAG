import asyncio

from app.catalog import SOURCES
from ingestion.index import LIMIT, extract, index


def test_sections():
    page = (
        "<main><nav>skip</nav><h2>Loops</h2><p> a  b </p><h3>Code</h3><pre>"
        + "x" * 2000
        + "</pre></main>"
    )
    rows = list(extract(SOURCES[0], page))
    assert rows[0]["text"] == "a b"
    assert len(rows) == 3 and "Code" in rows[1]["title"]
    assert all(len(r["text"]) <= LIMIT for r in rows)
    assert rows == list(extract(SOURCES[0], page))


def test_resume():
    class Store:
        def __init__(self):
            self.data = {}

        async def qdrant(self, method, path, body):
            if method == "POST":
                return [self.data[i] for i in body["ids"] if i in self.data]
            self.data.update({p["id"]: p for p in body["points"]})

        async def embed(self, texts):
            assert len(texts) <= 16
            return [[1] for _ in texts]

    cloud = Store()
    rows = list(
        extract(
            SOURCES[1],
            "<main>"
            + "".join(f"<h2>Item {i}</h2><p>Value {i}</p>" for i in range(17))
            + "</main>",
        )
    )
    assert asyncio.run(index(cloud, rows[:16])) == 16
    assert asyncio.run(index(cloud, rows)) == 1
