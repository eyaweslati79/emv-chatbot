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

### Layer 2: Embeddings & Semantic Search
- `POST /ingest` — extract PDF, generate embeddings (sentence-transformers), store chunks in Qdrant.
- `POST /search` — semantic search: takes a question, embeds it, queries Qdrant, returns top K chunks with scores.
- Qdrant collection creation, upsert, and similarity search working.

### Layer 3: LLM-Grounded Answers with Citations (NEW)
- `POST /answer` — end-to-end: search relevant chunks, generate answer via LLM or extractive mode, return citations.
- Support for **OpenAI** (gpt-4o-mini) or **extractive** (chunk-based) answer generation.
- Multi-turn conversation history support.

**Tests:** 28/29 pass (1 requires live Qdrant). All endpoints tested structurally.

Not implemented yet (planned next):

- Spring Boot `AiServiceClient` calling `/answer` instead of mock.
- Angular integration of real citations and conversation history.
- Azure deployment.
- Fine-tuned models or local LLMs (Ollama).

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

### 5. Get LLM-grounded answers with citations

```bash
curl -X POST http://localhost:8000/answer \
  -H "Content-Type: application/json" \
  -d '{
    "question": "Explain the difference between SDA and DDA",
    "bookFilter": "Book 2",
    "topK": 5,
    "conversationHistory": []
  }'
```

Response:
```json
{
  "answer": "SDA (Static Data Authentication) verifies issuer and static data using cryptographic keys [1], while DDA (Dynamic Data Authentication) uses dynamically generated signatures for each transaction [2]. DDA provides stronger security by preventing replay attacks.",
  "citations": [
    {
      "documentTitle": "EMV Book 2 - Security and Key Management",
      "book": "Book 2",
      "page": 37,
      "section": "5 Static Data Authentication",
      "excerpt": "SDA involves verification of issuer and data authenticity using cryptographic keys and certificates...",
      "score": 0.89
    },
    {
      "documentTitle": "EMV Book 2 - Security and Key Management",
      "book": "Book 2",
      "page": 51,
      "section": "6 Offline Dynamic Data Authentication",
      "excerpt": "DDA uses dynamically generated signatures to verify card data in each transaction...",
      "score": 0.85
    }
  ]
}
```

## LLM Configuration

By default, the service uses **extractive mode** (no external LLM, just formatted chunk extraction).

To enable **OpenAI** for better answer quality:

```bash
export OPENAI_API_KEY="sk-..."
export LLM_PROVIDER="openai"
uvicorn app.main:app --port 8000
```

Or in `.env`:
```
OPENAI_API_KEY=sk-...
LLM_PROVIDER=openai
OPENAI_MODEL=gpt-4o-mini
```

## Running tests

```bash
pytest
```

Covers `/health`, the text cleaner, the chunker, the PDF extractor (including
missing-file and invalid-PDF error cases), and `/ingest/preview` end to end
using a small PDF generated on the fly with PyMuPDF — no EMV specification
PDFs are committed to the repository.
