import bisect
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

# EMV Book PDFs render a chapter's opening page with the chapter number and
# title as two separate lines in a large font (a stylised cover heading),
# e.g. "5" then "Static Data Authentication (SDA)", whereas every following
# page repeats it as a small-font single-line running header ("5 Static
# Data Authentication (SDA)"), which _HEADING_PATTERN already catches.
# Table rows and Table of Contents entries have the exact same *line shape*
# (a bare number followed by a title-looking line) so shape alone is
# ambiguous; only the large font size reliably identifies a real chapter
# opening (see pdf_extractor.large_font_lines), so detection here is
# restricted to those pre-filtered lines.
_BARE_CHAPTER_NUMBER_PATTERN = re.compile(r"^(?P<number>\d{1,2})$")
_CHAPTER_TITLE_LINE_PATTERN = re.compile(r"^(?P<title>[A-Z][A-Za-z,/&()'\- ]{2,90})$")

# A Table of Contents entry, single-line or two-line, is always immediately
# followed by a bare page-reference number on its own line. A real running
# header/chapter opening never is (it's followed by body prose, boilerplate,
# or nothing), so this is used to reject ToC lines that otherwise match
# _HEADING_PATTERN or the chapter-opening pair.
_BARE_PAGE_NUMBER_PATTERN = re.compile(r"^\d{1,4}$")


def _detect_chapter_opening_headings(large_font_lines: list[str]) -> list[str]:
    """Pair up bare chapter numbers with their titles among a page's
    large-font lines only (see module docstring above for why plain line
    shape isn't enough on its own).
    """
    headings: list[str] = []
    i = 0
    while i < len(large_font_lines) - 1:
        number_match = _BARE_CHAPTER_NUMBER_PATTERN.match(large_font_lines[i].strip())
        title_match = _CHAPTER_TITLE_LINE_PATTERN.match(large_font_lines[i + 1].strip())
        if number_match and title_match:
            headings.append(f"{number_match.group('number')} {title_match.group('title')}".strip())
            i += 2
        else:
            i += 1
    return headings


class Chunk(TypedDict):
    documentId: str
    documentTitle: str
    originalFileName: str | None
    version: str | None
    page: int
    printedPage: str | None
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
    page_boundaries: list[tuple[int, tuple[int, str | None]]] = []
    candidate_boundaries: list[tuple[int, str]] = []
    heading_counts: dict[str, int] = {}

    offset = 0
    for extracted_page in pages:
        page_text = extracted_page["text"]
        page_boundaries.append(
            (offset, (extracted_page["page"], extracted_page.get("printed_page")))
        )

        lines = page_text.splitlines()
        for i, line in enumerate(lines):
            heading = _detect_heading(line)
            if heading:
                next_line = lines[i + 1] if i + 1 < len(lines) else ""
                if _BARE_PAGE_NUMBER_PATTERN.match(next_line.strip()):
                    continue  # Table of Contents entry, not a real heading.
                line_offset = offset + page_text.index(line)
                candidate_boundaries.append((line_offset, heading))
                heading_counts[heading] = heading_counts.get(heading, 0) + 1

        # Chapter-opening headings (large font, split across two lines)
        # can't be reliably found by scanning plain-text lines (see module
        # docstring), so they're registered once at the top of the page.
        for heading in _detect_chapter_opening_headings(extracted_page.get("large_font_lines", [])):
            candidate_boundaries.append((offset, heading))
            heading_counts[heading] = heading_counts.get(heading, 0) + 1

        text_parts.append(page_text)
        offset += len(page_text) + 1  # +1 for the "\n" joiner added below

    full_text = "\n".join(text_parts)

    # A numbered footnote or an isolated caption can also match the heading
    # shape once, but a real section title repeats as a running header on
    # every page of its section. Requiring at least one repeat filters out
    # those one-off false positives without needing font/layout info.
    section_boundaries = [
        (line_offset, heading)
        for line_offset, heading in candidate_boundaries
        if heading_counts[heading] > 1
    ]
    section_boundaries.sort(key=lambda boundary: boundary[0])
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


def _next_word_start(text: str, start: int, limit: int) -> int:
    """Advance `start` past a partial word so a chunk doesn't begin mid-word.

    The overlap step can place the next chunk's start inside a word (e.g.
    yielding "onse Cryptogram ..." instead of "Response Cryptogram ..."),
    which then shows up verbatim in answers and citation excerpts.
    """
    if start <= 0 or start >= len(text):
        return start
    if text[start - 1].isspace():
        return start
    cursor = start
    while cursor < limit and not text[cursor].isspace():
        cursor += 1
    return cursor if cursor < limit else start


def build_chunks(
    pages: list[ExtractedPage],
    document_id: str,
    document_title: str,
    original_file_name: str | None,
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

    section_offsets = [offset for offset, _ in section_boundaries]

    chunks: list[Chunk] = []
    start = 0

    while start < total_length:
        start = _next_word_start(full_text, start, min(start + 60, total_length))
        end = min(start + chunk_size, total_length)

        # Don't let a chunk cross into the next detected section: clip it to
        # the next heading boundary so a chunk never mixes two sections.
        next_boundary_idx = bisect.bisect_right(section_offsets, start)
        clipped_to_section = False
        if next_boundary_idx < len(section_offsets) and start < section_offsets[next_boundary_idx] < end:
            end = section_offsets[next_boundary_idx]
            clipped_to_section = True

        if not clipped_to_section and end < total_length:
            end = _nearest_whitespace_before(full_text, end, start + int(chunk_size * 0.5))

        chunk_text = full_text[start:end].strip()
        if chunk_text:
            page, printed_page = _lookup(
                page_boundaries, start, (pages[0]["page"], pages[0].get("printed_page"))
            )
            section = _lookup(section_boundaries, start, None)
            chunks.append(
                Chunk(
                    documentId=document_id,
                    documentTitle=document_title,
                    originalFileName=original_file_name,
                    version=version,
                    page=page,  # type: ignore[typeddict-item]
                    printedPage=printed_page,  # type: ignore[typeddict-item]
                    section=section,  # type: ignore[typeddict-item]
                    text=chunk_text,
                )
            )

        if end >= total_length:
            break
        # A section-boundary cut is already a clean split point: starting
        # the next chunk with the usual overlap would just re-include the
        # tail of the section we deliberately just cut away, and (when the
        # clipped chunk is shorter than chunk_overlap) can even push `end -
        # chunk_overlap` behind `start`, making the loop creep forward one
        # character at a time. So no overlap is applied across a clip.
        start = end if clipped_to_section else max(start + 1, end - chunk_overlap)

    return chunks
