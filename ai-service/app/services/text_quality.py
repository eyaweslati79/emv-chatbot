import re

from app.services.pdf_extractor import TABLE_ROW_PREFIX

_WHITESPACE = re.compile(r"\s+")

_MIN_WORDS = 12
_MIN_LOWERCASE_WORDS = 3

# Lines that are page furniture rather than content. Extraction interleaves
# them with the body text, so a quoted passage otherwise opens with the
# running header and footer before reaching the sentence that answers the
# question. Removing whole lines never alters a sentence: the header sits on
# its own line, separate from the prose.
_BOILERPLATE_LINE = [
    re.compile(r"^\d+(?:\.\d+)*\s+\S.*$"),            # running header: "11.2 Key Management Requirements"
    re.compile(r"^\d+(?:\.\d+)*$"),                   # a bare section number on its own line
    re.compile(r"^Page\s+([ivxlcdm]+|\d+)$", re.I),   # footer: "Page 116"
    re.compile(
        r"^(January|February|March|April|May|June|July|August|September|October|November|December)"
        r"\s+\d{4}$",
        re.I,
    ),                                                # footer: "November 2011"
]


def find_repeated_lines(page_texts: list[str], min_page_ratio: float = 0.35) -> list[str]:
    """Find short lines a document repeats on most of its pages.

    The book title and subtitle ("EMV 4.3 Book 2", "Security and Key
    Management") sit in every page header and cannot be recognised by shape
    — they look like ordinary title-case text. What gives them away is that
    they recur across the document, which real sentences do not.
    """
    if not page_texts:
        return []

    counts: dict[str, int] = {}
    for text in page_texts:
        # Count each line once per page: a line repeated within one page is
        # not evidence of a running header.
        for line in {ln.strip() for ln in text.split("\n") if ln.strip()}:
            if len(line) <= 60:
                counts[line] = counts.get(line, 0) + 1

    threshold = max(2, int(len(page_texts) * min_page_ratio))
    return [line for line, count in counts.items() if count >= threshold]


def strip_page_furniture(text: str, extra_boilerplate: list[str] | None = None) -> str:
    """Drop running headers and footers from an extracted passage.

    Only whole lines that are pure page furniture are removed; every
    sentence survives byte for byte, so the passage stays a verbatim quote
    of the document.

    `extra_boilerplate` carries document-specific repeated lines — the book
    title and subtitle appear on every page and cannot be matched by shape
    alone.
    """
    drop_exact = {line.strip().lower() for line in (extra_boilerplate or []) if line.strip()}

    kept: list[str] = []
    for raw_line in text.split("\n"):
        line = raw_line.strip()
        if not line:
            continue
        if line.startswith(TABLE_ROW_PREFIX):
            # Reconstructed table rows are kept whole: folding them into the
            # paragraph is exactly what made a table unreadable.
            kept.append(line)
            continue
        if line.lower() in drop_exact:
            continue
        if any(pattern.match(line) for pattern in _BOILERPLATE_LINE):
            continue
        kept.append(line)

    return join_preserving_tables(kept)


def join_preserving_tables(lines: list[str]) -> str:
    """Join prose lines into paragraphs while leaving table rows on their own.

    PDF prose is hard-wrapped mid-sentence, so those breaks must go; table
    rows carry meaning in their layout and must not be merged.
    """
    parts: list[str] = []
    prose: list[str] = []

    def flush() -> None:
        if prose:
            parts.append(_WHITESPACE.sub(" ", " ".join(prose)).strip())
            prose.clear()

    for line in lines:
        if line.startswith(TABLE_ROW_PREFIX):
            flush()
            parts.append(re.sub(r"[ \t]+", " ", line).strip())
        else:
            prose.append(line)
    flush()

    return "\n".join(part for part in parts if part).strip()


def has_substance(text: str) -> bool:
    """True when a passage carries information rather than page furniture.

    PDF extraction emits running headers and footers ("EMV 4.3 Book 2",
    "Page 37", a repeated section title) as their own chunks. Those score
    very highly on a question that echoes the section name — they match the
    words while answering nothing — and can fill every top-K slot, hiding
    the real content underneath.

    Length does most of the work, since headings are short. The lowercase
    check is a minimum count rather than a ratio on purpose: a dense
    technical sentence can be mostly acronyms and tag values (SDA, ARQC,
    9F4A) and must still qualify, whereas a stack of headings has almost no
    lowercase words at all.
    """
    words = _WHITESPACE.sub(" ", text).strip().split()
    if len(words) < _MIN_WORDS:
        return False
    lowercase_words = sum(1 for word in words if word[:1].islower())
    return lowercase_words >= _MIN_LOWERCASE_WORDS
