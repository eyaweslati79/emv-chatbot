# Sprint 0 — Requirements Analysis

## Project

Intelligent AI-based Chatbot for Technical Documentation Access — a documentation
assistant that helps new recruits and developers quickly access technical
information from EMV technical documentation (mainly EMV Book 2 — Security and
Key Management, and EMV Book 3 — Application Specification).

The target architecture is Retrieval-Augmented Generation (RAG): documents are
ingested, chunked, embedded, and stored in a vector database; user questions are
answered by retrieving relevant chunks and generating a grounded answer with
citations. This RAG pipeline is **not** implemented until Sprint 02. Sprint 0 and
Sprint 01 build the product foundation (auth, data model, CRUD, UI) around a
mocked AI response so the rest of the application does not need to change when
the real pipeline is plugged in.

## Functional modules

### Authentication module
Handles account registration, login, and session identity. Issues a JWT on
successful login, exposes the current authenticated user, and enforces
role-based access (`USER`, `ADMIN`, `EXPERT`) across the rest of the API.

### Document management module
Lets administrators manage the corpus of source documents (EMV Book 2, Book 3,
and future books). Supports uploading a PDF, viewing its metadata and status,
filtering by technology/book/version, and triggering indexing. In Sprint 01,
indexing is simulated (no real text extraction); in Sprint 02 it will drive the
real ingestion → chunking → embedding pipeline.

### Chatbot module
Accepts a user's technical question (optionally scoped to a book) inside a
conversation, forwards it to `AiServiceClient`, and returns a grounded answer
together with source citations (document, section, page, excerpt, relevance
score). In Sprint 01 `AiServiceClient` returns a fixed mocked answer; in
Sprint 02 it will call the real FastAPI RAG service.

### Conversation history module
Lets a user organize questions into conversations: create a conversation, list
their own conversations, rename or delete one, and retrieve the full message
history (user questions and assistant answers with citations) of a
conversation.

### Feedback module
Lets a user rate an assistant answer (like/dislike), optionally tag a category
(useful, incorrect, incomplete, missing source, wrong source, other) and leave
a comment. Feedback is the main signal used later to evaluate and improve the
RAG pipeline. Admins can review all submitted feedback.

### Admin module
Cross-cutting administrative capabilities layered over the modules above:
document upload/index/reindex/delete, and viewing all user feedback. Enforced
through role-based access control rather than a separate data model.
