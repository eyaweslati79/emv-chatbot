# EMV Chatbot

Intelligent AI-based chatbot for technical documentation access. Helps new
recruits and developers quickly find answers in EMV technical documentation
(EMV Book 2 — Security and Key Management, EMV Book 3 — Application
Specification) instead of manually searching hundreds of pages of PDF.

The target architecture is Retrieval-Augmented Generation (RAG), delivered
incrementally across sprints — see [docs/architecture.md](docs/architecture.md).

> Status: Sprint 0 (design) and Sprint 01 (first application version, mocked
> AI) — see [Sprint roadmap](#sprint-roadmap) below.

## Technologies

**Backend**: Spring Boot 3, Spring Security, JWT, MongoDB, REST API
**Frontend**: Angular, Tailwind CSS, Angular Router, HTTP interceptor, route guards
**Future AI service** (Sprint 02, not implemented yet): FastAPI, vector database, RAG pipeline

## Monorepo structure

```
emv-chatbot/
  backend/        Spring Boot API
  frontend/       Angular application
  docs/           Requirements, backlog, architecture, API reference
  docker-compose.yml
  README.md
```

## Documentation

- [docs/sprint0-requirements.md](docs/sprint0-requirements.md) — module descriptions
- [docs/sprint0-backlog.md](docs/sprint0-backlog.md) — user stories
- [docs/architecture.md](docs/architecture.md) — architecture and data model
- [docs/api-endpoints.md](docs/api-endpoints.md) — API reference

## Running the project

See below (this section is completed as of Sprint 01) or [How to run](#how-to-run) further down.

## Sprint roadmap

- **Sprint 0** — requirements, backlog, architecture docs, monorepo scaffold. Done.
- **Sprint 01** — auth (JWT), conversations, mocked chatbot, document management
  (simulated indexing), feedback, Angular UI, unit tests, basic Docker setup. In progress.
- **Sprint 02** (not started) — real PDF extraction, chunking, embeddings, vector
  database, FastAPI RAG service, Azure deployment.
