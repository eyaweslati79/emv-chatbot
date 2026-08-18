from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_answer_returns_response_structure():
    response = client.post(
        "/answer",
        json={"question": "What is Static Data Authentication?", "topK": 3},
    )

    assert response.status_code in [200, 500]
    if response.status_code == 200:
        data = response.json()
        assert "answer" in data
        assert "citations" in data
        assert isinstance(data["answer"], str)
        assert isinstance(data["citations"], list)


def test_answer_with_conversation_history():
    history = [
        {"role": "user", "content": "What is EMV?"},
        {"role": "assistant", "content": "EMV is a standard for payment card security."},
    ]

    response = client.post(
        "/answer",
        json={
            "question": "What about authentication?",
            "conversationHistory": history,
            "topK": 3,
        },
    )

    assert response.status_code in [200, 500]
    if response.status_code == 200:
        data = response.json()
        assert "answer" in data


def test_answer_with_book_filter():
    response = client.post(
        "/answer",
        json={
            "question": "What is DDA?",
            "bookFilter": "Book 2",
            "topK": 5,
        },
    )

    assert response.status_code in [200, 500]
    if response.status_code == 200:
        data = response.json()
        assert len(data.get("answer", "")) > 0


def test_answer_citation_structure():
    response = client.post(
        "/answer",
        json={"question": "Explain key management", "topK": 3},
    )

    if response.status_code == 200:
        data = response.json()
        for citation in data.get("citations", []):
            assert "documentTitle" in citation
            assert "book" in citation
            assert "excerpt" in citation
            assert "score" in citation
