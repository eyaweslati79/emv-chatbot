from qdrant_client import QdrantClient
from qdrant_client.http.models import Distance, PointStruct, VectorParams

from app.config import get_settings
from app.services.chunker import Chunk


class QdrantService:
    def __init__(self):
        settings = get_settings()
        self.client = QdrantClient(url=settings.qdrant_url)
        self.collection_name = settings.qdrant_collection
        self.embedding_dim = settings.embedding_dim
        self._ensure_collection()

    def _ensure_collection(self):
        """Create collection if it doesn't exist."""
        try:
            self.client.get_collection(self.collection_name)
        except Exception:
            self.client.create_collection(
                collection_name=self.collection_name,
                vectors_config=VectorParams(size=self.embedding_dim, distance=Distance.COSINE),
            )

    def upsert_chunks(self, chunks: list[Chunk], embeddings: list[list[float]]) -> int:
        """Store chunks with their embeddings in Qdrant.

        Returns the number of chunks upserted.
        """
        if not chunks or not embeddings:
            return 0

        points = [
            PointStruct(
                id=hash((chunk["documentId"], chunk["page"], i)) & 0x7FFFFFFF,
                vector=embeddings[i],
                payload={
                    "documentId": chunk["documentId"],
                    "documentTitle": chunk["documentTitle"],
                    "book": chunk["book"],
                    "version": chunk["version"],
                    "page": chunk["page"],
                    "section": chunk["section"],
                    "text": chunk["text"],
                },
            )
            for i, chunk in enumerate(chunks)
        ]

        self.client.upsert(collection_name=self.collection_name, points=points)
        return len(points)

    def search(self, query_embedding: list[float], top_k: int = 5, book_filter: str | None = None) -> list[dict]:
        """Search for the most similar chunks to a query embedding.

        Returns a list of dicts with score, documentTitle, book, page, section, text.
        """
        results = self.client.search(
            collection_name=self.collection_name,
            query_vector=query_embedding,
            limit=top_k,
            query_filter=None,
        )

        items = []
        for result in results:
            if book_filter and result.payload.get("book") != book_filter:
                continue
            items.append(
                {
                    "score": result.score,
                    "documentTitle": result.payload.get("documentTitle"),
                    "book": result.payload.get("book"),
                    "page": result.payload.get("page"),
                    "section": result.payload.get("section"),
                    "text": result.payload.get("text"),
                }
            )

        return items[:top_k]


_instance: QdrantService | None = None


def get_qdrant_service() -> QdrantService:
    global _instance
    if _instance is None:
        _instance = QdrantService()
    return _instance
