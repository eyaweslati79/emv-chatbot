import fitz
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _make_pdf(tmp_path):
    document = fitz.open()
    page = document.new_page()
    page.insert_text(
        (72, 72),
        "5 Static Data Authentication\nSDA DDA CDA APDU TLV ARQC ARPC SW1 SW2 9F4A 6A83 9000",
    )
    path = tmp_path / "book.pdf"
    document.save(str(path))
    document.close()
    return str(path)


def test_ingest_preview_returns_chunks_with_metadata(tmp_path):
    pdf_path = _make_pdf(tmp_path)

    response = client.post(
        "/ingest/preview",
        json={
            "documentId": "book2",
            "documentTitle": "EMV Book 2 - Security and Key Management",
            "originalFileName": "book2.pdf",
            "version": "4.3",
            "filePath": pdf_path,
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "PREVIEW_READY"
    assert data["pagesExtracted"] == 1
    assert data["chunksCreated"] >= 1
    assert data["sampleChunks"][0]["documentId"] == "book2"
    assert data["sampleChunks"][0]["originalFileName"] == "book2.pdf"


def test_ingest_preview_missing_file_returns_404():
    response = client.post(
        "/ingest/preview",
        json={
            "documentId": "book2",
            "documentTitle": "EMV Book 2",
            "originalFileName": "book2.pdf",
            "version": "4.3",
            "filePath": "does/not/exist.pdf",
        },
    )

    assert response.status_code == 404
