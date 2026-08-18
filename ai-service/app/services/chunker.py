import re
from typing import TypedDict

from app.services.pdf_extractor import ExtractedPage

# Matches EMV-style numbered headings such as:
#   "5 Static Data Authentication"
#   "5.1 Keys and Certificates"
#   "6 Commands for Financial Transaction"
_HEADING_PATTERN = re.compile(
    r"^(?P<number>\d+(?:\.\d+){0,3})\s+(?P<title>[A-Z][A-Za-z0-9,/&()'\- ]{2,90})$"
)


class Chunk(TypedDict):
    documentId: str
    documentTitle: str
    book: str
    version: str | None
    page: int
    section: str | None
    text: str


def _detect_heading(line: str) -> str | None:
    match = _HEADING_PATTERN.match(line.strip())
    if not match:
        return None
    return f"{match.group('number')} {match.group('title')}".strip()


def _build_offset_maps(
    pages: list[ExtractedPage],
) -> tuple[str, list[tuple[int, int]], list[tuple[int, str]]]:
    """Concatenate page texts and record, per character offset, which page
    and which section heading that offset falls under.
    """
    text_parts: list[str] = []
    page_boundaries: list[tuple[int, int]] = []
    section_boundaries: list[tuple[int, str]] = []

    offset = 0
    for extracted_page in pages:
        page_number = extracted_page["page"]
        page_text = extracted_page["text"]
        page_boundaries.append((offset, page_number))

        for line in page_text.splitlines():
            heading = _detect_heading(line)
            if heading:
                line_offset = offset + page_text.index(line)
                section_boundaries.append((line_offset, heading))

        text_parts.append(page_text)
        offset += len(page_text) + 1  # +1 for the "\n" joiner added below

    full_text = "\n".join(text_parts)
    return full_text, page_boundaries, section_boundaries


def _lookup(boundaries: list[tuple[int, object]], offset: int, default: object) -> object:
    result = default
    for boundary_offset, value in boundaries:
        if boundary_offset <= offset:
            result = value
        else:
            break
    return result


def _nearest_whitespace_before(text: str, end: int, earliest: int) -> int:
    """Back off `end` to just after the previous whitespace so a chunk
    boundary doesn't land in the middle of a word. Falls back to a hard
    cut at `end` if no whitespace is found within range.
    """
    if end >= len(text):
        return end
    cursor = end
    while cursor > earliest and not text[cursor - 1].isspace():
        cursor -= 1
    return cursor if cursor > earliest else end


def build_chunks(
    pages: list[ExtractedPage],
    document_id: str,
    document_title: str,
    book: str,
    version: str | None,
    chunk_size: int,
    chunk_overlap: int,
) -> list[Chunk]:
    """Split extracted, cleaned pages into overlapping chunks with metadata.

    Chunks are sliced from the pages concatenated in order, using a
    page-offset map to preserve real page numbers and a heading-offset map
    for a best-effort section title.
    """
    full_text, page_boundaries, section_boundaries = _build_offset_maps(pages)
    total_length = len(full_text)
    if total_length == 0:
        return []

    chunks: list[Chunk] = []
    start = 0

    while start < total_length:
        end = min(start + chunk_size, total_length)
        if end < total_length:
            end = _nearest_whitespace_before(full_text, end, start + int(chunk_size * 0.5))

        chunk_text = full_text[start:end].strip()
        if chunk_text:
            page = _lookup(page_boundaries, start, pages[0]["page"])
            section = _lookup(section_boundaries, start, None)
            chunks.append(
                Chunk(
                    documentId=document_id,
                    documentTitle=document_title,
                    book=book,
                    version=version,
                    page=page,  # type: ignore[typeddict-item]
                    section=section,  # type: ignore[typeddict-item]
                    text=chunk_text,
                )
            )

        if end >= total_length:
            break
        start = max(start + 1, end - chunk_overlap)

    return chunks
