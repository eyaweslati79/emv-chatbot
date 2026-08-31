from pydantic import BaseModel


class IngestRequest(BaseModel):
    documentId: str
    documentTitle: str
    originalFileName: str | None = None
    version: str | None = None
    filePath: str


class IngestResponse(BaseModel):
    documentId: str
    status: str
    chunkCount: int
    message: str


class ChunkPreview(BaseModel):
    documentId: str
    documentTitle: str
    originalFileName: str | None = None
    version: str | None = None
    page: int
    printedPage: str | None = None
    section: str | None = None
    text: str


class IngestPreviewResponse(BaseModel):
    status: str
    pagesExtracted: int
    chunksCreated: int
    sampleChunks: list[ChunkPreview]
