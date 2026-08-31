from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import health, ingestion, search, answer, documents

settings = get_settings()

app = FastAPI(
    title="EMV Chatbot AI Service",
    description="RAG pipeline service: PDF ingestion, chunking, embeddings, semantic search and answer generation.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_allowed_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(ingestion.router)
app.include_router(search.router)
app.include_router(answer.router)
app.include_router(documents.router)
