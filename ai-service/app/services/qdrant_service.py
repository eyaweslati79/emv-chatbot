import re

from qdrant_client import QdrantClient
from qdrant_client.http.models import (
    Distance,
    FieldCondition,
    Filter,
    FilterSelector,
    MatchValue,
    PointStruct,
    VectorParams,
)

from app.config import get_settings
from app.services.chunker import Chunk
from app.services.text_quality import has_substance

_WHITESPACE = re.compile(r"\s+")


def _source_key(file_path: str) -> str:
    """Normalize a PDF path so the same file is recognised however it was
    spelled by the caller (backslashes vs forward slashes, case, trailing
    whitespace). Only the file name is used: the backend resolves paths
    against its own documents directory, which need not match the path a
    manual /ingest call used for the same book.
    """
    normalized = file_path.replace("\\", "/").strip().rstrip("/")
    return normalized.rsplit("/", 1)[-1].lower()


def _dedupe_key(text: str) -> str:
    """Normalize a chunk's text into a key used to spot near-identical
    duplicates (e.g. from overlapping chunk windows or re-ingestion).
    """
    return _WHITESPACE.sub(" ", text).strip().lower()[:300]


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

    def _delete_where(self, key: str, value: str) -> None:
        self.client.delete(
            collection_name=self.collection_name,
            points_selector=FilterSelector(
                filter=Filter(must=[FieldCondition(key=key, match=MatchValue(value=value))])
            ),
        )

    def delete_document(self, document_id: str) -> None:
        """Remove every vector belonging to a document."""
        self._delete_where("documentId", document_id)

    def upsert_chunks(
        self, chunks: list[Chunk], embeddings: list[list[float]], source_file: str | None = None
    ) -> int:
        """Store chunks with their embeddings in Qdrant, replacing whatever
        was previously indexed for the same document or source PDF.

        Returns the number of chunks upserted.

        Both purges are needed. Point ids derive from (documentId, page,
        chunk index), so re-ingesting a document that now yields fewer
        chunks would strand the surplus points. And the same PDF can arrive
        under two different documentIds — an ad-hoc one from a manual
        /ingest call, the MongoDB record id from the backend — which would
        index the whole book twice instead of replacing it. Purging on the
        source path as well keys the document on what actually identifies
        it: the file itself.
        """
        if not chunks or not embeddings:
            return 0

        for document_id in {chunk["documentId"] for chunk in chunks}:
            self.delete_document(document_id)
        if source_file:
            self._delete_where("sourceFile", _source_key(source_file))

        points = [
            PointStruct(
                id=hash((chunk["documentId"], chunk["page"], i)) & 0x7FFFFFFF,
                vector=embeddings[i],
                payload={
                    "documentId": chunk["documentId"],
                    "documentTitle": chunk["documentTitle"],
                    "originalFileName": chunk["originalFileName"],
                    "version": chunk["version"],
                    "page": chunk["page"],
                    "printedPage": chunk["printedPage"],
                    "section": chunk["section"],
                    "text": chunk["text"],
                    "sourceFile": _source_key(source_file) if source_file else None,
                },
            )
            for i, chunk in enumerate(chunks)
        ]

        self.client.upsert(collection_name=self.collection_name, points=points)
        return len(points)

    def search(self, query_embedding: list[float], document_id: str, top_k: int = 5) -> list[dict]:
        """Search the chunks of one document for the closest matches.

        Scoping to `document_id` is mandatory, not optional: a question is
        always asked about the document the user uploaded and selected, so
        results must never leak in from another user's document.

        Near-duplicate chunks (same text, e.g. from overlapping windows) are
        collapsed to their highest-scoring copy, and header-only fragments
        are skipped: they out-score real content on a question that echoes
        their section title and would otherwise fill every slot, leaving the
        passage that actually answers the question unreachable.
        """
        query_filter = Filter(
            must=[FieldCondition(key="documentId", match=MatchValue(value=document_id))]
        )

        response = self.client.query_points(
            collection_name=self.collection_name,
            query=query_embedding,
            # Over-fetch generously: dedup and the header filter both discard
            # candidates, and headings cluster at the top of the ranking.
            limit=max(top_k * 8, 40),
            query_filter=query_filter,
        )

        items = []
        seen: set[str] = set()
        for result in response.points:
            text = result.payload.get("text", "")
            if not has_substance(text):
                continue
            key = _dedupe_key(text)
            if key in seen:
                continue
            seen.add(key)
            items.append(
                {
                    "score": result.score,
                    "documentId": result.payload.get("documentId"),
                    "documentTitle": result.payload.get("documentTitle"),
                    "originalFileName": result.payload.get("originalFileName"),
                    "page": result.payload.get("page"),
                    "printedPage": result.payload.get("printedPage"),
                    "section": result.payload.get("section"),
                    "text": text,
                }
            )
            if len(items) >= top_k:
                break

        return items


_instance: QdrantService | None = None


def get_qdrant_service() -> QdrantService:
    global _instance
    if _instance is None:
        _instance = QdrantService()
    return _instance
