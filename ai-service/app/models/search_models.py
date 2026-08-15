from pydantic import BaseModel


class SearchRequest(BaseModel):
    question: str
    bookFilter: str | None = None
    topK: int = 5


class SearchResultItem(BaseModel):
    documentTitle: str
    book: str
    section: str | None = None
    page: int | None = None
    text: str
    score: float


class SearchResponse(BaseModel):
    results: list[SearchResultItem]
