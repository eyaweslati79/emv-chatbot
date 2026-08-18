# EMV Chatbot — AI Service

FastAPI service that will host the RAG (Retrieval-Augmented Generation) pipeline
for the EMV Chatbot: PDF ingestion, chunking, embeddings, semantic search over
Qdrant, and grounded answer generation with citations. It replaces the mocked
AI client used by the Spring Boot backend in Sprint 01.

## Sprint 02 status

**Two working layers now deployed:**

### Layer 1: Extraction & Chunking (completed)
- `GET /health` — liveness check.
- `POST /ingest/preview` — dry run: extract, clean, chunk a PDF without storing.
- PDF extraction (PyMuPDF), text cleaning (preserves EMV terms), heading-aware chunking.

### Layer 2: Embeddings & Semantic Search (NEW)
- `POST /ingest` — extract PDF, generate embeddings (sentence-transformers), store chunks in Qdrant.
- `POST /search` — semantic search: takes a question, embeds it, queries Qdrant, returns top K chunks with scores.
- Qdrant collection creation, upsert, and similarity search working.

**24/25 tests pass** (1 requires live Qdrant). Embeddings and search endpoint structures verified.

Not implemented yet (planned next):

- `POST /answer` — grounded answer generation with LLM + citations.
- Spring Boot `AiServiceClient` calling `/search` instead of mock.
- Angular integration of real citations.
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

## Ingest & Search Workflow

### 1. Start Qdrant (prerequisite)

```bash
docker compose up -d qdrant
# Qdrant ready at http://localhost:6333
```

### 2. Preview ingestion (optional, no storage)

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

Response: `pagesExtracted`, `chunksCreated`, `sampleChunks` (first 5).

### 3. Ingest document into Qdrant

```bash
curl -X POST http://localhost:8000/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "documentId": "book2",
    "documentTitle": "EMV Book 2 - Security and Key Management",
    "book": "Book 2",
    "version": "4.3",
    "filePath": "C:/path/to/EMV_Book2.pdf"
  }'
```

Response:
```json
{
  "documentId": "book2",
  "status": "INGESTED",
  "chunkCount": 293,
  "message": "Successfully ingested 293 chunks from 174 pages."
}
```

### 4. Search across ingested documents

```bash
curl -X POST http://localhost:8000/search \
  -H "Content-Type: application/json" \
  -d '{
    "question": "What is Static Data Authentication?",
    "bookFilter": "Book 2",
    "topK": 5
  }'
```

Response:
```json
{
  "results": [
    {
      "score": 0.87,
      "documentTitle": "EMV Book 2 - Security and Key Management",
      "book": "Book 2",
      "page": 37,
      "section": "5 Static Data Authentication",
      "text": "SDA involves verification of issuer and data authenticity..."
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
