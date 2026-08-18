import fitz
import pytest

from app.services.pdf_extractor import extract_pdf_pages


def _make_pdf(tmp_path, pages_text):
    document = fitz.open()
    for text in pages_text:
        page = document.new_page()
        if text:
            page.insert_text((72, 72), text)
    path = tmp_path / "sample.pdf"
    document.save(str(path))
    document.close()
    return str(path)


def test_extract_pdf_pages_returns_text_and_real_page_numbers(tmp_path):
    pdf_path = _make_pdf(tmp_path, ["Hello page one", "Hello page two"])

    pages = extract_pdf_pages(pdf_path)

    assert len(pages) == 2
    assert pages[0]["page"] == 1
    assert "Hello page one" in pages[0]["text"]
    assert pages[1]["page"] == 2
    assert "Hello page two" in pages[1]["text"]


def test_extract_pdf_pages_handles_empty_page(tmp_path):
    pdf_path = _make_pdf(tmp_path, ["Some text", ""])

    pages = extract_pdf_pages(pdf_path)

    assert pages[1]["text"] == ""


def test_extract_pdf_pages_missing_file_raises_file_not_found(tmp_path):
    missing_path = tmp_path / "does_not_exist.pdf"

    with pytest.raises(FileNotFoundError):
        extract_pdf_pages(str(missing_path))


def test_extract_pdf_pages_invalid_pdf_raises_value_error(tmp_path):
    bad_file = tmp_path / "not_a_pdf.pdf"
    bad_file.write_text("this is definitely not a pdf")

    with pytest.raises(ValueError):
        extract_pdf_pages(str(bad_file))
