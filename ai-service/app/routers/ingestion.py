from fastapi import APIRouter, HTTPException

from app.config import get_settings
from app.models.ingestion_models import ChunkPreview, IngestPreviewResponse, IngestRequest
from app.services.chunker import build_chunks
from app.services.pdf_extractor import extract_pdf_pages
from app.services.text_cleaner import clean_text

router = APIRouter(prefix="/ingest", tags=["ingestion"])

_SAMPLE_CHUNK_COUNT = 5


@router.post("/preview", response_model=IngestPreviewResponse)
def preview_ingestion(request: IngestRequest) -> IngestPreviewResponse:
    """Extract, clean and chunk a PDF without storing anything in Qdrant.

    Used to validate extraction and chunking quality before wiring up
    embeddings and vector storage.
    """
    settings = get_settings()

    try:
        pages = extract_pdf_pages(request.filePath)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    cleaned_pages = [{"page": page["page"], "text": clean_text(page["text"])} for page in pages]

    chunks = build_chunks(
        pages=cleaned_pages,
        document_id=request.documentId,
        document_title=request.documentTitle,
        book=request.book,
        version=request.version,
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
    )

    return IngestPreviewResponse(
        status="PREVIEW_READY",
        pagesExtracted=len(pages),
        chunksCreated=len(chunks),
        sampleChunks=[ChunkPreview(**chunk) for chunk in chunks[:_SAMPLE_CHUNK_COUNT]],
    )
