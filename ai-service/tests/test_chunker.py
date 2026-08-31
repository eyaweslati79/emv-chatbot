from app.services.chunker import build_chunks


def test_build_chunks_detects_heading_and_splits_long_page():
    # A real section heading repeats as a running header on every page it
    # covers (see chunker._build_offset_maps), so the fixture repeats it
    # across two pages instead of using a single one-off occurrence.
    pages = [
        {"page": 1, "printed_page": None, "text": "5 Static Data Authentication\n" + ("word " * 140)},
        {"page": 2, "printed_page": None, "text": "5 Static Data Authentication\n" + ("word " * 140)},
    ]

    chunks = build_chunks(
        pages, "doc1", "Title", "spec.pdf", "4.3", chunk_size=200, chunk_overlap=50
    )

    assert len(chunks) > 1
    assert chunks[0]["page"] == 1
    assert chunks[0]["section"] == "5 Static Data Authentication"
    assert chunks[0]["documentId"] == "doc1"
    assert chunks[0]["originalFileName"] == "spec.pdf"


def test_build_chunks_empty_pages_returns_empty_list():
    assert build_chunks([], "doc1", "Title", "spec.pdf", "4.3", 800, 150) == []


def test_build_chunks_without_heading_has_no_section():
    pages = [{"page": 1, "printed_page": None, "text": "just plain body text " * 50}]

    chunks = build_chunks(pages, "doc1", "Title", "spec.pdf", "1", 100, 20)

    assert chunks[0]["section"] is None


def test_build_chunks_tracks_page_across_page_boundary():
    pages = [
        {"page": 1, "printed_page": None, "text": "short page one text"},
        {"page": 2, "printed_page": None, "text": "6 Commands for Financial Transaction\n" + ("word " * 300)},
    ]

    chunks = build_chunks(pages, "doc", "Title", "spec.pdf", "1", chunk_size=200, chunk_overlap=50)

    pages_seen = {chunk["page"] for chunk in chunks}
    assert 1 in pages_seen
    assert 2 in pages_seen


def test_build_chunks_does_not_split_words():
    pages = [{"page": 1, "printed_page": None, "text": "word " * 200}]

    chunks = build_chunks(pages, "doc", "Title", "spec.pdf", "1", chunk_size=100, chunk_overlap=20)

    for chunk in chunks:
        assert not chunk["text"].startswith(" ")
        assert "  " not in chunk["text"]
