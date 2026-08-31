import re

_WHITESPACE = re.compile(r"\s+")

_MIN_WORDS = 12
_MIN_LOWERCASE_WORDS = 3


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
