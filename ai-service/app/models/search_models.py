from pydantic import BaseModel


class SearchRequest(BaseModel):
    question: str
    # Searches are scoped to a single uploaded document: the user asks about
    # the PDF they uploaded, never across the whole corpus.
    documentId: str
    topK: int = 5


class SearchResultItem(BaseModel):
    documentId: str
    documentTitle: str
    originalFileName: str | None = None
    section: str | None = None
    page: int | None = None
    printedPage: str | None = None
    text: str
    score: float


class SearchResponse(BaseModel):
    results: list[SearchResultItem]
