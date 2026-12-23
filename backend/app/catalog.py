import json
from hashlib import sha256
from pathlib import Path
from uuid import NAMESPACE_URL, uuid5

SOURCES = json.loads(Path(__file__).with_name("sources.json").read_text("utf8"))
FOUNDATIONS = json.loads(Path(__file__).with_name("foundations.json").read_text("utf8"))
TECHNOLOGIES = {
    "python": "Python",
    "sql": "SQL · PostgreSQL",
    "git": "Git",
    "docker": "Docker",
}


def chunk(source, title, text):
    digest = sha256(text.encode()).hexdigest()
    key = f"{source['url']}|{source['version']}|{title}|{digest}"
    return {
        "technology": source["technology"],
        "version": source["version"],
        "title": title,
        "url": source["url"],
        "text": text,
        "content_hash": digest,
        "chunk_id": str(uuid5(NAMESPACE_URL, key)),
    }
