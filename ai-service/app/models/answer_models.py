from pydantic import BaseModel


class ConversationTurn(BaseModel):
    role: str
    content: str


class AnswerRequest(BaseModel):
    question: str
    bookFilter: str | None = None
    topK: int = 5
    conversationHistory: list[ConversationTurn] = []


class Citation(BaseModel):
    documentTitle: str
    book: str
    section: str | None = None
    page: int | None = None
    excerpt: str
    score: float


class AnswerResponse(BaseModel):
    answer: str
    citations: list[Citation]
