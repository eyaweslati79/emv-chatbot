from fastapi import APIRouter, HTTPException

from app.services.qdrant_service import get_qdrant_service

router = APIRouter(prefix="/documents", tags=["documents"])


@router.delete("/{document_id}")
def delete_document(document_id: str) -> dict:
    """Drop every vector belonging to a document.

    Called when the backend deletes an uploaded document, so its passages
    stop showing up in search.
    """
    try:
        get_qdrant_service().delete_document(document_id)
        return {"documentId": document_id, "status": "DELETED"}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
