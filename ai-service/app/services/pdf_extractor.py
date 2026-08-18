from pathlib import Path
from typing import TypedDict

import fitz  # PyMuPDF


class ExtractedPage(TypedDict):
    page: int
    text: str


def extract_pdf_pages(file_path: str) -> list[ExtractedPage]:
    """Extract text page by page from a local PDF file.

    Pages are 1-indexed to match how they are cited to users. Empty pages
    are kept in the result with an empty string so page numbering stays
    aligned with the source document.
    """
    path = Path(file_path)
    if not path.is_file():
        raise FileNotFoundError(f"PDF file not found: {file_path}")

    try:
        document = fitz.open(path)
    except Exception as exc:
        raise ValueError(f"File is not a valid PDF: {file_path}") from exc

    try:
        if document.is_pdf is False:
            raise ValueError(f"File is not a valid PDF: {file_path}")

        pages: list[ExtractedPage] = []
        for index, pdf_page in enumerate(document):
            text = pdf_page.get_text().strip()
            pages.append({"page": index + 1, "text": text})
        return pages
    finally:
        document.close()
