import re
import statistics
from pathlib import Path
from typing import TypedDict

import fitz  # PyMuPDF

# Documents print their own page number in the footer ("Page 116", "Page iii").
# That is the number a reader cites, and it differs from the physical page
# index because of front matter — Book 2's printed page 116 is the PDF's
# 128th page.
_PRINTED_PAGE = re.compile(r"^Page\s+([ivxlcdm]+|\d+)$", re.IGNORECASE)


class ExtractedPage(TypedDict):
    page: int
    printed_page: str | None
    text: str
    large_font_lines: list[str]


def _printed_page_label(text: str) -> str | None:
    """Read the page number the document prints on itself, if any."""
    for line in text.splitlines():
        match = _PRINTED_PAGE.match(line.strip())
        if match:
            return match.group(1)
    return None


def _large_font_lines(pdf_page: "fitz.Page") -> list[str]:
    """Return lines rendered noticeably larger than the page's body text.

    EMV Book PDFs render a chapter's opening title in a large font (e.g.
    18pt) while body text, tables, and the Table of Contents all use the
    same small body font (e.g. 10-11pt). Line *shape* alone (a bare number
    followed by a title-looking line) is ambiguous with numbered table rows
    and Table of Contents entries, but font size reliably tells them apart,
    so this is used to find real chapter-opening headings.
    """
    line_records: list[tuple[str, float]] = []
    for block in pdf_page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            spans = line.get("spans", [])
            text = "".join(span["text"] for span in spans).strip()
            if not text or not spans:
                continue
            max_size = max(span["size"] for span in spans)
            line_records.append((text, max_size))

    if not line_records:
        return []

    sizes = [size for _, size in line_records]
    body_size = statistics.median(sizes)
    threshold = body_size + 3

    return [text for text, size in line_records if size > threshold]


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
            pages.append(
                {
                    "page": index + 1,
                    "printed_page": _printed_page_label(text),
                    "text": text,
                    "large_font_lines": _large_font_lines(pdf_page),
                }
            )
        return pages
    finally:
        document.close()
