from fastapi import APIRouter, HTTPException

from app.models.answer_models import AnswerRequest, AnswerResponse, Citation
from app.models.search_models import SearchResultItem
from app.services.answer_generator import get_answer_generator
from app.services.embeddings import get_embedding_service
from app.services.qdrant_service import get_qdrant_service

router = APIRouter(prefix="/answer", tags=["answer"])

_EXCERPT_MAX_CHARS = 400


@router.post("", response_model=AnswerResponse)
def answer(request: AnswerRequest) -> AnswerResponse:
    """Answer a question by quoting the selected document.

    1. Search that document's chunks only.
    2. Quote the relevant passages verbatim (no generation).
    3. Return the passages' provenance as citations.
    """
    try:
        embedding_service = get_embedding_service()
        question_embedding = embedding_service.embed(request.question)

        qdrant_service = get_qdrant_service()
        search_results = qdrant_service.search(
            query_embedding=question_embedding,
            document_id=request.documentId,
            top_k=request.topK,
        )
        chunks = [SearchResultItem(**result) for result in search_results]

        answer_generator = get_answer_generator()
        answer_text, cited_chunks = answer_generator.generate_answer(
            question=request.question,
            chunks=chunks,
            conversation_history=request.conversationHistory,
        )

        citations = [
            Citation(
                documentId=chunk.documentId,
                documentTitle=chunk.documentTitle,
                originalFileName=chunk.originalFileName,
                section=chunk.section,
                page=chunk.page,
                printedPage=chunk.printedPage,
                excerpt=chunk.text[:_EXCERPT_MAX_CHARS],
                score=chunk.score,
            )
            for chunk in cited_chunks
        ]

        return AnswerResponse(answer=answer_text, citations=citations)

    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
