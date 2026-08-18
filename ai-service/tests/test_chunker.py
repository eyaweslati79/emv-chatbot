from app.services.chunker import build_chunks


def test_build_chunks_detects_heading_and_splits_long_page():
    pages = [{"page": 1, "text": "5 Static Data Authentication\n" + ("word " * 300)}]

    chunks = build_chunks(
        pages, "doc1", "Title", "Book 2", "4.3", chunk_size=200, chunk_overlap=50
    )

    assert len(chunks) > 1
    assert chunks[0]["page"] == 1
    assert chunks[0]["section"] == "5 Static Data Authentication"
    assert chunks[0]["documentId"] == "doc1"
    assert chunks[0]["book"] == "Book 2"


def test_build_chunks_empty_pages_returns_empty_list():
    assert build_chunks([], "doc1", "Title", "Book 2", "4.3", 800, 150) == []


def test_build_chunks_without_heading_has_no_section():
    pages = [{"page": 1, "text": "just plain body text " * 50}]

    chunks = build_chunks(pages, "doc1", "Title", "Book", "1", 100, 20)

    assert chunks[0]["section"] is None


def test_build_chunks_tracks_page_across_page_boundary():
    pages = [
        {"page": 1, "text": "short page one text"},
        {"page": 2, "text": "6 Commands for Financial Transaction\n" + ("word " * 300)},
    ]

    chunks = build_chunks(pages, "doc", "Title", "Book", "1", chunk_size=200, chunk_overlap=50)

    pages_seen = {chunk["page"] for chunk in chunks}
    assert 1 in pages_seen
    assert 2 in pages_seen


def test_build_chunks_does_not_split_words():
    pages = [{"page": 1, "text": "word " * 200}]

    chunks = build_chunks(pages, "doc", "Title", "Book", "1", chunk_size=100, chunk_overlap=20)

    for chunk in chunks:
        assert not chunk["text"].startswith(" ")
        assert "  " not in chunk["text"]
