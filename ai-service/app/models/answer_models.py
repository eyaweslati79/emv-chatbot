from pydantic import BaseModel


class ConversationTurn(BaseModel):
    role: str
    content: str


class AnswerRequest(BaseModel):
    question: str
    # The uploaded document the question is about. Answers never draw on
    # anything outside it.
    documentId: str
    topK: int = 5
    conversationHistory: list[ConversationTurn] = []


class Citation(BaseModel):
    documentId: str | None = None
    documentTitle: str
    originalFileName: str | None = None
    section: str | None = None
    page: int | None = None
    printedPage: str | None = None
    excerpt: str
    score: float


class AnswerResponse(BaseModel):
    answer: str
    citations: list[Citation]
