# API Endpoints

Base URL (dev): `http://localhost:8080`

All endpoints (except register/login) require header `Authorization: Bearer <jwt>`.

## Auth

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Create a new USER account |
| POST | `/api/auth/login` | Public | Authenticate, returns JWT + user |
| GET | `/api/auth/me` | Authenticated | Return the current authenticated user |

## Conversations

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/conversations` | Authenticated | List the current user's conversations |
| POST | `/api/conversations` | Authenticated | Create a new conversation |
| GET | `/api/conversations/{id}/messages` | Authenticated | List messages of a conversation |
| PATCH | `/api/conversations/{id}` | Authenticated | Rename a conversation |
| DELETE | `/api/conversations/{id}` | Authenticated | Delete a conversation |

## Chat

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/api/chat/ask` | Authenticated | Ask a question in a conversation, get a mocked AI answer with citations |

## Documents

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/api/documents` | Authenticated | List documents (filterable by technology/book/version) |
| GET | `/api/documents/{id}` | Authenticated | Get document details |
| POST | `/api/documents/upload` | Admin | Upload a PDF document (metadata only, no extraction) |
| POST | `/api/documents/{id}/index` | Admin | Simulate indexing (UPLOADED/FAILED -> PROCESSING -> INDEXED) |
| POST | `/api/documents/{id}/reindex` | Admin | Simulate re-indexing an already indexed document |
| DELETE | `/api/documents/{id}` | Admin | Delete a document |

## Feedback

| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/api/messages/{messageId}/feedback` | Authenticated | Submit like/dislike + optional category/comment on an assistant message |
| GET | `/api/admin/feedback` | Admin | List all feedback |

## Error format

All errors returned by the global exception handler follow:

```json
{
  "timestamp": "2026-07-28T10:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Human readable message",
  "path": "/api/auth/login"
}
```
