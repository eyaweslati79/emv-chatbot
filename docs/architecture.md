# Architecture

## High-level view

```
Angular Frontend
      |
      | HTTPS / REST (JSON, JWT bearer)
      v
Spring Boot Backend
      |
      | in-process call
      v
AiServiceClient (interface)
      |
      | Sprint 01: mocked implementation, in-process
      | Sprint 02: HTTP call to FastAPI service
      v
Future FastAPI AI/RAG Service
      |
      v
Vector Database (future)
```

## Backend layering

```
Controller -> Service -> Repository -> MongoDB
                |
                v
          AiServiceClient (ai package)
```

Controllers only translate HTTP <-> DTOs and delegate to services. Services hold
business logic and orchestrate repositories. Repositories are Spring Data
MongoDB interfaces. Entities are never returned directly from controllers —
DTOs are used for all requests/responses.

## AiServiceClient

`com.example.emvchatbot.ai.AiServiceClient` is the single extension point the
rest of the backend depends on to obtain an answer for a question. The chat
module calls only this interface, never a concrete RAG implementation.

- Sprint 01: `MockAiServiceClient` returns a fixed answer + citations so the
  full conversation/chat/citation flow can be built and tested end-to-end.
- Sprint 02: a new implementation (e.g. `RagAiServiceClient`) will call the
  FastAPI RAG service over HTTP (question + optional book filter in, answer +
  citations out) using the exact same interface, so no caller code changes.

## Data storage

### MongoDB (implemented in Sprint 01)

| Collection | Purpose |
|---|---|
| `users` | Registered users: identity, credentials (hashed), role |
| `conversations` | A user's named conversation threads |
| `messages` | Individual user/assistant messages within a conversation, including embedded citations |
| `documents` | Source document metadata and indexing status (EMV Book 2/3, technology, version, chunk count) |
| `feedback` | User ratings/comments on assistant messages |

### Future vector database (Sprint 02, not implemented yet)

| Store | Purpose |
|---|---|
| Document chunks | Cleaned, chunked text extracted from source PDFs |
| Embeddings | Vector representations of each chunk, used for semantic similarity search |
| Semantic search results | Retrieved top-k chunks per query, used to ground generated answers and produce citations |

## Security

- Stateless JWT authentication (`Authorization: Bearer <token>`).
- Passwords hashed with BCrypt, never logged or returned in DTOs.
- Role-based authorization: `USER`, `ADMIN`, `EXPERT`.
  - Public: register, login.
  - Authenticated (any role): conversations, chat, feedback submission.
  - Admin only: document upload/index/reindex/delete, admin feedback view.
- CORS restricted to the Angular dev/prod origin(s), configured via
  environment variables — no wildcard in combination with credentials.
- Secrets (JWT signing key, Mongo URI) are supplied via environment variables,
  never hardcoded.

## Frontend layering

```
features/*        -> route-level pages (auth, chat, documents, admin-feedback)
core/services      -> HTTP clients talking to the backend
core/guards         -> route protection (auth.guard, role.guard)
core/interceptors  -> jwt.interceptor attaches Authorization header
core/models        -> TypeScript interfaces mirroring backend DTOs
shared/            -> reusable UI components (layout, citation card, etc.)
```
