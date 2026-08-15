from pydantic import BaseModel


class IngestRequest(BaseModel):
    documentId: str
    documentTitle: str
    book: str
    version: str | None = None
    filePath: str


class IngestResponse(BaseModel):
    documentId: str
    status: str
    chunkCount: int
    message: str
