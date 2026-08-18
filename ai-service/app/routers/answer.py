from fastapi import APIRouter, HTTPException

from app.models.answer_models import AnswerRequest, AnswerResponse, Citation, ConversationTurn
from app.services.answer_generator import get_answer_generator
from app.services.embeddings import get_embedding_service
from app.services.qdrant_service import get_qdrant_service

router = APIRouter(prefix="/answer", tags=["answer"])


@router.post("", response_model=AnswerResponse)
def answer(request: AnswerRequest) -> AnswerResponse:
    """Generate an answer grounded in retrieved documents.

    1. Search for relevant chunks using the question.
    2. Generate an answer using the LLM (or extractive mode).
    3. Extract and return citations.
    """
    try:
        embedding_service = get_embedding_service()
        question_embedding = embedding_service.embed(request.question)

        qdrant_service = get_qdrant_service()
        search_results = qdrant_service.search(
            query_embedding=question_embedding,
            top_k=request.topK,
            book_filter=request.bookFilter,
        )

        answer_generator = get_answer_generator()
        answer_text, cited_chunks = answer_generator.generate_answer(
            question=request.question,
            chunks=search_results,  # type: ignore
            conversation_history=request.conversationHistory,
        )

        citations = [
            Citation(
                documentTitle=chunk.get("documentTitle"),
                book=chunk.get("book"),
                section=chunk.get("section"),
                page=chunk.get("page"),
                excerpt=chunk.get("text", "")[:200],
                score=chunk.get("score", 0.0),
            )
            for chunk in cited_chunks
        ]

        return AnswerResponse(answer=answer_text, citations=citations)

    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
