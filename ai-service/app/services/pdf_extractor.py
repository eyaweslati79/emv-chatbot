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


# Marker for a reconstructed table row. Everything downstream (furniture
# stripping, answer formatting, the UI) keys off it to keep the row on its
# own line instead of folding it into the surrounding paragraph.
TABLE_ROW_PREFIX = "| "

# A word joins a row when their vertical extents overlap by at least this
# fraction. Fixed-height bands mis-assign cells, because a tall wrapped cell
# and the single-character marks beside it do not share a baseline.
_ROW_OVERLAP = 0.5
_CELL_GAP = 12.0     # points: a horizontal gap this wide separates two cells
_MIN_CELLS = 3       # fewer columns than this is prose, not a table


def _table_aware_text(pdf_page: "fitz.Page") -> str:
    """Extract page text, rebuilding table rows from word geometry.

    Plain extraction emits one table cell per line, so a row like
    "x | x | 1 | ... | DDA supported" arrives as a stream of isolated
    tokens; joined back into a paragraph it reads as "x x x x x x x DDA
    supported" and the column each mark belongs to is lost.

    Words carry coordinates, so rows can be rebuilt: group by vertical
    band, then split on horizontal gaps. Rows come back as
    "| a | b | c |" lines; prose is unaffected because a wrapped sentence
    has no wide internal gaps and yields a single cell.
    """
    words = pdf_page.get_text("words")
    if not words:
        return pdf_page.get_text().strip()

    rows: list[dict] = []
    for word in sorted(words, key=lambda w: (w[1], w[0])):
        top, bottom = word[1], word[3]
        for row in rows:
            overlap = min(row["bottom"], bottom) - max(row["top"], top)
            height = min(row["bottom"] - row["top"], bottom - top)
            if height > 0 and overlap / height >= _ROW_OVERLAP:
                row["words"].append(word)
                row["top"] = min(row["top"], top)
                row["bottom"] = max(row["bottom"], bottom)
                break
        else:
            rows.append({"top": top, "bottom": bottom, "words": [word]})

    lines: list[tuple[list[str], list[float]]] = []
    for row in rows:
        ordered = sorted(row["words"], key=lambda w: w[0])
        cells: list[str] = []
        starts: list[float] = []
        current: list[str] = []
        previous_right: float | None = None
        for word in ordered:
            if previous_right is None or word[0] - previous_right > _CELL_GAP:
                if current:
                    cells.append(" ".join(current))
                    current = []
                starts.append(word[0])
            current.append(word[4])
            previous_right = word[2]
        if current:
            cells.append(" ".join(current))
        lines.append((cells, starts))

    return "\n".join(_render_lines(lines))


def _render_lines(lines: list[tuple[list[str], list[float]]]) -> list[str]:
    """Turn grouped cells into text, folding wrapped cells into their row.

    A table's last column often wraps ("Terminal risk management is to" /
    "be performed"), landing in its own band with a single cell. Left on
    its own it would read as a stray sentence, so it is appended to the
    preceding row's last cell — which is where the document shows it.
    """
    rendered: list[str] = []
    last_row_index: int | None = None
    last_cell_start: float | None = None

    for cells, starts in lines:
        if len(cells) >= _MIN_CELLS:
            rendered.append(TABLE_ROW_PREFIX + " | ".join(cells) + " |")
            last_row_index = len(rendered) - 1
            last_cell_start = starts[-1] if starts else None
            continue

        texts = [cell.strip() for cell in cells if cell.strip()]
        if not texts:
            last_row_index = None
            continue

        # Only a genuine wrap continues the row: it starts under the column
        # it belongs to. Text returning to the left margin is the table's
        # caption or the next paragraph, and folding that in was swallowing
        # whole sentences into the final cell.
        continues_last_cell = (
            last_row_index is not None
            and len(texts) == 1
            and last_cell_start is not None
            and starts
            and abs(starts[0] - last_cell_start) <= _CELL_GAP
        )
        if continues_last_cell:
            row = rendered[last_row_index]
            rendered[last_row_index] = row[: -len(" |")] + " " + texts[0] + " |"
            continue

        # Two cells on one visual row are the left and right running headers
        # sitting at opposite page margins, or the footer's page number and
        # date — not a table. Kept as separate lines so each stays
        # recognisable as page furniture and can be stripped.
        rendered.extend(texts)
        last_cell_start = None
        last_row_index = None

    return rendered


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
            text = _table_aware_text(pdf_page).strip()
            # Read the page label from the plain extraction: it does not
            # depend on how table rows were reconstructed.
            printed = _printed_page_label(pdf_page.get_text())
            pages.append(
                {
                    "page": index + 1,
                    "printed_page": printed,
                    "text": text,
                    "large_font_lines": _large_font_lines(pdf_page),
                }
            )
        return pages
    finally:
        document.close()
