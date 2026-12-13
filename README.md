# EMV Chatbot

Intelligent AI-based chatbot for technical documentation access. A user
uploads a technical PDF and asks questions about it; the assistant answers by
quoting the document, never by writing its own explanation.

The architecture is Retrieval-Augmented Generation (RAG), delivered
incrementally across sprints — see [docs/architecture.md](docs/architecture.md).

## How the chatbot works

**The chatbot only answers from the document the user uploaded and selected.**

1. **Upload a PDF.** The file is stored on the server and recorded against the
   user who uploaded it.
2. **Wait for indexing.** The AI service extracts the text, cleans it, splits
   it into chunks, embeds them and stores the vectors in Qdrant. The document
   moves `UPLOADED → PROCESSING → INDEXED`.
3. **Ask a question.** Questions are disabled until the document is `INDEXED`.
4. **Receive exact PDF passages.** The answer is the relevant text copied
   verbatim from the PDF, followed by source cards showing the document, page
   and section. No similarity percentage is shown: the passage is reproduced
   word for word, so a score would read as "this answer is only 80% right"
   when the text is identical to the source. Retrieval scores are still used
   internally to decide whether a passage is relevant at all.

Two properties are deliberate:

- **Answers are extractive, not generated.** Passages are reproduced word for
  word, so wording, technical terms, acronyms (SDA, DDA, CDA, APDU, TLV, ARQC,
  ARPC, SW1, SW2) and tag values (9F4A, 9F32, 8F, 90) are preserved exactly.
  Nothing is paraphrased, summarised, or drawn from general knowledge.
- **The assistant refuses rather than guesses.** If no passage in the uploaded
  document is relevant enough, it replies:
  `The information was not found in the uploaded document.`

Each user sees and queries only their own uploaded documents; an ADMIN can see
all of them.

## Account management

**My Profile** (sidebar → *My Profile*, or the user card at the bottom of the
sidebar) lets a signed-in user manage their own account:

- **View** their name, email, role, join date, and how many documents and
  conversations are attached to the account.
- **Update** their first name, last name and email. Changing the email also
  changes the address used to sign in: the backend re-issues the JWT (its
  subject is the email, so the old token would stop working) and moves the
  user's documents across, since documents are scoped by uploader email.
- **Change their password**, confirming the current one first. The new
  password must be at least 8 characters and different from the old one.
- **Delete their account**, confirming with their password *and* by typing
  `DELETE`. This is irreversible and cascades: uploaded PDFs (the stored file
  and its vectors in Qdrant), conversations with all their messages, and
  feedback are removed before the user record itself.

## Technologies

**Backend**: Spring Boot 3, Spring Security, JWT, MongoDB, REST API
**Frontend**: Angular (standalone components), Angular Router, HTTP interceptor, route guards
**AI service**: FastAPI, PyMuPDF, sentence-transformers, Qdrant vector database

## Monorepo structure

```
emv-chatbot/
  backend/        Spring Boot API (auth, conversations, documents, chat, feedback)
  frontend/       Angular application
  ai-service/     FastAPI RAG service (extraction, chunking, embeddings, search)
  docs/           Requirements, backlog, architecture, API reference
  docker-compose.yml
  README.md
```

Uploaded PDFs are written to `backend/uploads/` and are **not** committed
(see `.gitignore`).

## Running the project

MongoDB runs natively on port 27017; `docker-compose.yml` only starts Qdrant.

```bash
# Terminal 1 — Qdrant
docker compose up -d

# Terminal 2 — AI service
cd ai-service
.venv/Scripts/activate          # Windows (use source .venv/bin/activate on Unix)
uvicorn app.main:app --port 8000

# Terminal 3 — backend
cd backend
mvn spring-boot:run

# Terminal 4 — frontend
cd frontend
ng serve
```

Then open http://localhost:4200, sign in, upload a PDF and ask a question
about it.

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `AI_SERVICE_URL` | `http://localhost:8000` | FastAPI service URL used by the backend |
| `DOCUMENTS_UPLOAD_DIR` | `uploads` | Where uploaded PDFs are stored |
| `DOCUMENTS_MAX_FILE_SIZE` | `26214400` (25 MB) | Maximum upload size |
| `MONGO_URI` | `mongodb://localhost:27017/emv_chatbot` | MongoDB connection |
| `QDRANT_URL` | `http://localhost:6333` | Qdrant connection |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200` | Allowed frontend origin |

## Tests

```bash
cd ai-service && python -m pytest          # AI service
cd backend && mvn test                     # Backend
cd frontend && ng test --watch=false       # Frontend
```

## Documentation

- [docs/sprint0-requirements.md](docs/sprint0-requirements.md) — module descriptions
- [docs/sprint0-backlog.md](docs/sprint0-backlog.md) — user stories
- [docs/architecture.md](docs/architecture.md) — architecture and data model
- [docs/api-endpoints.md](docs/api-endpoints.md) — API reference

## Sprint roadmap

- **Sprint 0** — requirements, backlog, architecture docs, monorepo scaffold. Done.
- **Sprint 01** — auth (JWT), conversations, mocked chatbot, document management,
  feedback, Angular UI, unit tests, basic Docker setup. Done.
- **Sprint 02** — real PDF extraction, chunking, embeddings, Qdrant vector search,
  FastAPI RAG service, user-uploaded documents and extractive PDF answers. Done.
- **Next** — deployment (Azure), monitoring, CI/CD.
