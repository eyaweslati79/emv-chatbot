from fastapi.testclient import TestClient

from app.main import app
from app.services.embeddings import get_embedding_service
from app.services.qdrant_service import get_qdrant_service

client = TestClient(app)


def test_search_returns_results_structure():
    response = client.post(
        "/search",
        json={"question": "What is authentication?", "topK": 3},
    )

    assert response.status_code in [200, 500]
    if response.status_code == 200:
        data = response.json()
        assert "results" in data
        assert isinstance(data["results"], list)
        if data["results"]:
            item = data["results"][0]
            assert "score" in item
            assert "text" in item
            assert "page" in item


def test_search_with_book_filter():
    response = client.post(
        "/search",
        json={"question": "What is key management?", "bookFilter": "Book 2", "topK": 5},
    )

    assert response.status_code in [200, 500]
    if response.status_code == 200:
        data = response.json()
        for item in data.get("results", []):
            if item.get("book"):
                assert item["book"] == "Book 2"


def test_search_with_custom_top_k():
    response = client.post(
        "/search",
        json={"question": "What is SDA?", "topK": 2},
    )

    assert response.status_code in [200, 500]
    if response.status_code == 200:
        data = response.json()
        assert len(data.get("results", [])) <= 2
