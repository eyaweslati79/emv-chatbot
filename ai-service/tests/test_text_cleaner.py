from app.services.text_cleaner import clean_text


def test_collapses_multiple_spaces():
    assert clean_text("hello    world") == "hello world"


def test_collapses_repeated_blank_lines():
    assert clean_text("a\n\n\n\n\nb") == "a\n\nb"


def test_normalizes_line_breaks():
    assert clean_text("a\r\nb\rc") == "a\nb\nc"


def test_preserves_emv_terms_and_hex_values():
    text = "Use SDA, DDA, CDA, APDU, TLV, ARQC, ARPC, SW1, SW2, tag 9F4A, hex 6A83 9000"

    assert clean_text(text) == text


def test_empty_string_returns_empty():
    assert clean_text("") == ""
