# EMV Chatbot — AI Service

FastAPI service that will host the RAG (Retrieval-Augmented Generation) pipeline
for the EMV Chatbot: PDF ingestion, chunking, embeddings, semantic search over
Qdrant, and grounded answer generation with citations. It replaces the mocked
AI client used by the Spring Boot backend in Sprint 01.

## Sprint 02 status

This is the **first working foundation**, not the full RAG pipeline yet.

Implemented in this step:

- `GET /health` — liveness check.
- `POST /ingest/preview` — extracts a local PDF, cleans the text, and splits
  it into chunks with metadata (document, book, version, page, section). It
  is a dry run: **nothing is stored in Qdrant yet**.
- PDF extraction (PyMuPDF), text cleaning (whitespace-only, preserves EMV
  acronyms and hex values), and a simple heading-aware chunker.
- Qdrant added to `docker-compose.yml`, running but not yet used by any code.

Not implemented yet (planned next):

- Embeddings generation (sentence-transformers) and storing chunks in Qdrant.
- `POST /search` — semantic search over the indexed chunks.
- `POST /answer` — grounded answer generation with citations.
- Spring Boot `AiServiceClient` calling this service instead of the mock.
- Angular changes to surface real citations.
- Azure deployment.

## Requirements

- Python 3.11+ (developed/tested with 3.12).
- Docker, for running Qdrant (and MongoDB) via `docker-compose.yml`.

`sentence-transformers` and `qdrant-client` are already in `requirements.txt`
so the environment is ready for the next step, but they are not imported by
any code yet — this step only needs FastAPI, PyMuPDF, and pytest to run.

## Setup

From the `ai-service/` directory:

```bash
python -m venv .venv
.venv\Scripts\activate      # Windows
# source .venv/bin/activate  # macOS/Linux

pip install -r requirements.txt
```

## Running the service

```bash
uvicorn app.main:app --reload --port 8000
```

- Health check: http://localhost:8000/health → `{"status": "UP"}`
- Swagger UI: http://localhost:8000/docs

## Running Qdrant (Docker Compose)

From the repository root:

```bash
docker compose up -d qdrant
```

Qdrant will be reachable at http://localhost:6333. (No code talks to it yet —
this just makes it available for the next step.)

## Testing `/ingest/preview`

With the server running, send a local PDF path (e.g. one of the EMV
specification books already on disk — do not commit these PDFs to the repo):

```bash
curl -X POST http://localhost:8000/ingest/preview \
  -H "Content-Type: application/json" \
  -d '{
    "documentId": "book2",
    "documentTitle": "EMV Book 2 - Security and Key Management",
    "book": "Book 2",
    "version": "4.3",
    "filePath": "C:/path/to/EMV_Book2.pdf"
  }'
```

Expected response shape:

```json
{
  "status": "PREVIEW_READY",
  "pagesExtracted": 162,
  "chunksCreated": 500,
  "sampleChunks": [
    {
      "documentId": "book2",
      "documentTitle": "EMV Book 2 - Security and Key Management",
      "book": "Book 2",
      "version": "4.3",
      "page": 37,
      "section": "5 Static Data Authentication",
      "text": "..."
    }
  ]
}
```

## Running tests

```bash
pytest
```

Covers `/health`, the text cleaner, the chunker, the PDF extractor (including
missing-file and invalid-PDF error cases), and `/ingest/preview` end to end
using a small PDF generated on the fly with PyMuPDF — no EMV specification
PDFs are committed to the repository.
