from fastapi import APIRouter, HTTPException

from app.models.search_models import SearchRequest, SearchResponse, SearchResultItem
from app.services.embeddings import get_embedding_service
from app.services.qdrant_service import get_qdrant_service

router = APIRouter(prefix="/search", tags=["search"])


@router.post("", response_model=SearchResponse)
def search(request: SearchRequest) -> SearchResponse:
    """Search for chunks semantically similar to a question."""
    try:
        embedding_service = get_embedding_service()
        question_embedding = embedding_service.embed(request.question)

        qdrant_service = get_qdrant_service()
        results = qdrant_service.search(
            query_embedding=question_embedding,
            top_k=request.topK,
            book_filter=request.bookFilter,
        )

        items = [SearchResultItem(**result) for result in results]
        return SearchResponse(results=items)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
