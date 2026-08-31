import re

_TRAILING_SPACE = re.compile(r"[ \t]+$", re.MULTILINE)
_MULTIPLE_SPACES = re.compile(r"[ \t]{2,}")
_MULTIPLE_BLANK_LINES = re.compile(r"\n{3,}")
# Private Use Area code points: PDFs render bullet glyphs from a symbol font
# (e.g. Wingdings) through this range when there's no real Unicode bullet
# character behind them. They carry no text content, only render as "�", so
# stripping them is layout cleanup, not a token rewrite.
_PRIVATE_USE_AREA = re.compile(r"[-]")


def clean_text(text: str) -> str:
    """Whitespace-only cleanup that never touches word content.

    This intentionally does not lowercase, strip punctuation, or rewrite
    tokens: EMV acronyms (SDA, DDA, CDA, APDU, TLV, ARQC, ARPC, SW1, SW2),
    tag names (9F4A) and hex values (6A83, 9000) must survive untouched, so
    the only transformations are on whitespace layout.
    """
    if not text:
        return ""

    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    normalized = _PRIVATE_USE_AREA.sub("", normalized)
    normalized = _TRAILING_SPACE.sub("", normalized)
    normalized = _MULTIPLE_SPACES.sub(" ", normalized)
    normalized = _MULTIPLE_BLANK_LINES.sub("\n\n", normalized)

    return normalized.strip()
