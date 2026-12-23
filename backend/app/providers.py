import os
import re

import httpx

from .config import COLLECTION

DIMENSIONS = 768
EMBED = "gemini-embedding-2"
GOOGLE = "https://generativelanguage.googleapis.com/v1beta/models/"


class Cloud:
    def __init__(self, client: httpx.AsyncClient):
        self.client = client
        url = os.environ["QDRANT_URL"].rstrip("/")
        if not re.fullmatch(
            r"https://[a-zA-Z0-9.-]+(:443|:6333)?", url
        ) or not re.fullmatch(r"[\w-]+", COLLECTION):
            raise ValueError("Check QDRANT_URL and QDRANT_COLLECTION")
        self.base = f"{url}/collections/{COLLECTION}"
        self.qheaders = {"api-key": os.environ["QDRANT_API_KEY"]}
        self.gheaders = {"x-goog-api-key": os.environ["GEMINI_API_KEY"]}
        if not all([*self.qheaders.values(), *self.gheaders.values()]):
            raise ValueError("Missing provider credentials")

    async def qdrant(self, method, path="", body=None):
        response = await self.client.request(
            method, self.base + path, headers=self.qheaders, json=body
        )
        return response.raise_for_status().json()["result"]

    async def embed(self, texts: list[str]):
        requests = [
            {
                "model": f"models/{EMBED}",
                "content": {"parts": [{"text": text}]},
                "outputDimensionality": DIMENSIONS,
            }
            for text in texts
        ]
        response = await self.client.post(
            f"{GOOGLE}{EMBED}:batchEmbedContents",
            headers=self.gheaders,
            json={"requests": requests},
        )
        vectors = [
            row["values"] for row in response.raise_for_status().json()["embeddings"]
        ]
        if len(vectors) != len(texts) or any(len(v) != DIMENSIONS for v in vectors):
            raise ValueError("Unexpected embedding shape")
        return vectors
