import fitz
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def _make_pdf(tmp_path):
    document = fitz.open()
    page = document.new_page()
    page.insert_text(
        (72, 72),
        "5 Static Data Authentication\nSDA involves verification of issuer and data authenticity using cryptographic keys and certificates.",
    )
    path = tmp_path / "test.pdf"
    document.save(str(path))
    document.close()
    return str(path)


def test_ingest_full_returns_ingested_status(tmp_path):
    pdf_path = _make_pdf(tmp_path)

    response = client.post(
        "/ingest",
        json={
            "documentId": "testdoc",
            "documentTitle": "Test Document",
            "originalFileName": "test.pdf",
            "version": "1.0",
            "filePath": pdf_path,
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "INGESTED"
    assert data["documentId"] == "testdoc"
    assert data["chunkCount"] >= 1


def test_ingest_missing_file_returns_404():
    response = client.post(
        "/ingest",
        json={
            "documentId": "testdoc",
            "documentTitle": "Test",
            "originalFileName": "missing.pdf",
            "version": "1.0",
            "filePath": "does/not/exist.pdf",
        },
    )

    assert response.status_code == 404
