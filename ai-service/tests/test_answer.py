import pytest

from app.models.search_models import SearchResultItem
from app.services.answer_generator import NOT_FOUND_MESSAGE, AnswerGenerator


def _chunk(text: str, score: float, page: int = 1) -> SearchResultItem:
    return SearchResultItem(
        documentId="doc-1",
        documentTitle="Uploaded Spec",
        originalFileName="spec.pdf",
        section="5 Static Data Authentication (SDA)",
        page=page,
        text=text,
        score=score,
    )


@pytest.fixture
def generator() -> AnswerGenerator:
    return AnswerGenerator()


def test_answer_quotes_chunk_text_verbatim(generator):
    passage = (
        "Offline static data authentication is performed by the terminal using a "
        "digital signature scheme based on public key techniques."
    )

    answer, cited = generator.generate_answer("What is static data authentication?", [_chunk(passage, 0.8)])

    assert passage in answer
    assert answer.startswith("Answer from the document:")
    assert len(cited) == 1


def test_answer_preserves_emv_terms_and_tags(generator):
    passage = "The Static Data Authentication Tag List (tag '9F4A') and SDA, DDA, CDA use APDU and TLV encoding with SW1 SW2 '9000'."

    answer, _ = generator.generate_answer("What is the SDA tag list?", [_chunk(passage, 0.9)])

    for token in ["9F4A", "SDA", "DDA", "CDA", "APDU", "TLV", "SW1", "SW2", "9000"]:
        assert token in answer


def test_answer_refuses_when_no_chunks(generator):
    answer, cited = generator.generate_answer("Who is the president of France?", [])

    assert answer == NOT_FOUND_MESSAGE
    assert cited == []


def test_answer_refuses_when_scores_below_threshold(generator):
    weak = _chunk("Unrelated boilerplate about page numbering.", 0.05)

    answer, cited = generator.generate_answer("What is static data authentication?", [weak])

    assert answer == NOT_FOUND_MESSAGE
    assert cited == []


def test_answer_refuses_when_no_keyword_overlap(generator):
    # Clears the similarity threshold but shares no term with the question:
    # vector similarity alone would happily return it.
    off_topic = _chunk("The terminal shall display the amount to the cardholder.", 0.7)

    answer, cited = generator.generate_answer("Who is the president of France?", [off_topic])

    assert answer == NOT_FOUND_MESSAGE
    assert cited == []


def test_answer_labels_multiple_passages(generator):
    chunks = [
        _chunk(
            "Static data authentication verifies that the issuer data stored on the card "
            "has not been altered since personalisation.",
            0.9,
            page=10,
        ),
        _chunk(
            "Static data authentication requires a certification authority that signs the "
            "issuer public keys used by the terminal.",
            0.85,
            page=11,
        ),
    ]

    answer, cited = generator.generate_answer("What is static data authentication?", chunks)

    assert "Passage 1:" in answer
    assert "Passage 2:" in answer
    assert len(cited) == 2


def test_answer_skips_header_only_fragments(generator):
    # Extraction leaves running headers in their own chunk; they echo the
    # section title so they score highly while answering nothing.
    header = _chunk("5 Static Data Authentication (SDA) EMV 4.3 Book 2 Page 37 November 2011", 0.95)
    body = _chunk(
        "Offline static data authentication is performed by the terminal using a digital "
        "signature scheme based on public key techniques.",
        0.80,
    )

    answer, cited = generator.generate_answer("What is static data authentication?", [header, body])

    assert "Page 37 November 2011" not in answer
    assert len(cited) == 1
    assert cited[0] is body


def test_answer_keeps_acronym_dense_passages(generator):
    # Mostly acronyms and tag values, which a lowercase-ratio filter would
    # wrongly discard — this is exactly the content that must be preserved.
    dense = _chunk(
        "The ARQC and ARPC are returned in the GENERATE AC response with SW1 SW2 '9000', "
        "using TLV tags 9F4A, 9F32 and 8F over the APDU.",
        0.8,
    )

    answer, cited = generator.generate_answer("What is the ARQC?", [dense])

    assert "ARQC" in answer
    assert "9F4A" in answer
    assert len(cited) == 1


def test_answer_never_exceeds_configured_passage_cap(generator):
    chunks = [_chunk(f"Static data authentication detail {i}.", 0.9, page=i) for i in range(10)]

    _, cited = generator.generate_answer("What is static data authentication?", chunks)

    assert len(cited) <= generator.settings.max_answer_passages
