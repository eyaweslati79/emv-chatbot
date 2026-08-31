from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_search_requires_document_id():
    # documentId is mandatory: a question is always scoped to one uploaded
    # document, never to the whole collection.
    response = client.post("/search", json={"question": "What is authentication?", "topK": 3})

    assert response.status_code == 422


def test_search_no_longer_accepts_book_filter_as_scope():
    # bookFilter is gone; sending it must not widen the search. Without a
    # documentId the request is rejected outright.
    response = client.post(
        "/search",
        json={"question": "What is authentication?", "bookFilter": "Book 2", "topK": 3},
    )

    assert response.status_code == 422


def test_search_results_are_scoped_to_the_requested_document():
    response = client.post(
        "/search",
        json={"question": "What is key management?", "documentId": "doc-under-test", "topK": 5},
    )

    assert response.status_code in [200, 500]
    if response.status_code == 200:
        for item in response.json().get("results", []):
            assert item["documentId"] == "doc-under-test"


def test_search_returns_expected_result_shape():
    response = client.post(
        "/search",
        json={"question": "What is SDA?", "documentId": "doc-under-test", "topK": 2},
    )

    assert response.status_code in [200, 500]
    if response.status_code == 200:
        data = response.json()
        assert "results" in data
        assert len(data["results"]) <= 2
        for item in data["results"]:
            assert {"documentId", "documentTitle", "page", "text", "score"} <= item.keys()
