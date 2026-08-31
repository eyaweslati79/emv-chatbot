from fastapi import APIRouter, HTTPException

from app.config import get_settings
from app.models.ingestion_models import ChunkPreview, IngestPreviewResponse, IngestRequest, IngestResponse
from app.services.chunker import build_chunks
from app.services.embeddings import get_embedding_service
from app.services.pdf_extractor import extract_pdf_pages
from app.services.qdrant_service import get_qdrant_service
from app.services.text_cleaner import clean_text
from app.services.text_quality import find_repeated_lines, has_substance, strip_page_furniture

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

    cleaned_pages = [
        {
            "page": page["page"],
            "printed_page": page["printed_page"],
            "text": clean_text(page["text"]),
            "large_font_lines": page["large_font_lines"],
        }
        for page in pages
    ]

    chunks = build_chunks(
        pages=cleaned_pages,
        document_id=request.documentId,
        document_title=request.documentTitle,
        original_file_name=request.originalFileName,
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


@router.post("", response_model=IngestResponse)
def ingest(request: IngestRequest) -> IngestResponse:
    """Extract, clean, chunk, embed, and store a PDF in Qdrant."""
    settings = get_settings()

    try:
        pages = extract_pdf_pages(request.filePath)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    cleaned_pages = [
        {
            "page": page["page"],
            "printed_page": page["printed_page"],
            "text": clean_text(page["text"]),
            "large_font_lines": page["large_font_lines"],
        }
        for page in pages
    ]

    chunks = build_chunks(
        pages=cleaned_pages,
        document_id=request.documentId,
        document_title=request.documentTitle,
        original_file_name=request.originalFileName,
        version=request.version,
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
    )

    if not chunks:
        return IngestResponse(
            documentId=request.documentId,
            status="NO_CHUNKS",
            chunkCount=0,
            message="No chunks were created from the PDF.",
        )

    # Section detection needs the running headers, so they are only removed
    # now that every chunk knows its page and section. Storing the cleaned
    # text keeps the header out of both the embedding and the quoted answer.
    repeated = find_repeated_lines([page["text"] for page in cleaned_pages])
    for chunk in chunks:
        chunk["text"] = strip_page_furniture(chunk["text"], repeated)
    chunks = [chunk for chunk in chunks if has_substance(chunk["text"])]

    if not chunks:
        return IngestResponse(
            documentId=request.documentId,
            status="NO_CHUNKS",
            chunkCount=0,
            message="No usable text was found in the PDF.",
        )

    embedding_service = get_embedding_service()
    chunk_texts = [chunk["text"] for chunk in chunks]
    embeddings = embedding_service.embed_batch(chunk_texts)

    qdrant_service = get_qdrant_service()
    upserted_count = qdrant_service.upsert_chunks(chunks, embeddings, source_file=request.filePath)

    return IngestResponse(
        documentId=request.documentId,
        status="INGESTED",
        chunkCount=upserted_count,
        message=f"Successfully ingested {upserted_count} chunks from {len(pages)} pages.",
    )
