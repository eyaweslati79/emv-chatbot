import re
from typing import TypedDict

from app.config import get_settings
from app.models.search_models import SearchResultItem

NOT_FOUND_MESSAGE = "The information was not found in the uploaded document."

_ANSWER_HEADER = "Answer from the document:"

_STOPWORDS = {
    "what", "is", "are", "the", "a", "an", "of", "in", "to", "and", "for",
    "explain", "difference", "between", "how", "does", "do", "which", "who",
    "when", "where", "why", "on", "with", "this", "that", "it", "its", "be",
    "can", "should", "must", "was", "were", "there", "about", "from", "by",
}

_WHITESPACE = re.compile(r"\s+")


class ConversationTurn(TypedDict):
    role: str
    content: str


def _key_terms(question: str) -> list[str]:
    words = re.findall(r"[A-Za-z0-9][A-Za-z0-9\-']*", question)
    return [w for w in words if w.lower() not in _STOPWORDS and len(w) > 1]


def _term_overlap(text: str, terms: list[str]) -> int:
    low = text.lower()
    return sum(1 for term in terms if term.lower() in low)


def _has_substance(text: str) -> bool:
    """Reject passages that carry no information.

    PDF extraction interleaves running headers and footers ("EMV 4.3 Book 2",
    "Page 37", a repeated section title) with the body, and a chunk made only
    of those scores very highly on a question that echoes the section name —
    it matches the words while answering nothing.

    Length does most of the work, since headings are short. The lowercase
    check is a minimum count rather than a ratio on purpose: a dense
    technical sentence can be mostly acronyms and tag values (SDA, ARQC,
    9F4A) and must still qualify, whereas a stack of headings has almost no
    lowercase words at all.
    """
    words = _WHITESPACE.sub(" ", text).strip().split()
    if len(words) < 12:
        return False
    lowercase_words = sum(1 for w in words if w[:1].islower())
    return lowercase_words >= 3


class AnswerGenerator:
    """Builds answers by quoting the document, never by writing new prose.

    The service runs in extractive mode by design: the returned answer is
    the retrieved passages reproduced verbatim, so wording, EMV terminology
    (SDA, DDA, CDA, APDU, TLV, ARQC, ARPC, SW1/SW2) and tag values (9F4A,
    9F32, 8F, 90) survive exactly as the PDF spells them. Nothing is
    paraphrased, summarised, or supplied from general knowledge.
    """

    def __init__(self):
        self.settings = get_settings()

    def generate_answer(
        self,
        question: str,
        chunks: list[SearchResultItem],
        conversation_history: list[ConversationTurn] | None = None,
    ) -> tuple[str, list[SearchResultItem]]:
        """Return (answer_text, cited_chunks).

        `conversation_history` is accepted so the caller's contract is
        unchanged, but it is deliberately unused: an extractive answer must
        depend only on what the document says, not on the dialogue so far.
        """
        relevant = self._select_relevant(question, chunks)
        if not relevant:
            return NOT_FOUND_MESSAGE, []

        lines = [_ANSWER_HEADER, ""]
        if len(relevant) == 1:
            lines.append(f'"{self._clean(relevant[0].text)}"')
        else:
            for i, chunk in enumerate(relevant, 1):
                lines.append(f"Passage {i}:")
                lines.append(f'"{self._clean(chunk.text)}"')
                lines.append("")

        return "\n".join(lines).strip(), relevant

    def _select_relevant(
        self, question: str, chunks: list[SearchResultItem]
    ) -> list[SearchResultItem]:
        """Keep only passages confidently about the question.

        Three gates, all required. The similarity threshold rejects a
        document that simply has nothing on the topic. The keyword check
        catches the case where every passage clears the threshold merely by
        being from the same technical domain — vector similarity alone is
        happy to return the "closest" chunk even when it answers nothing.
        The substance check drops header-only fragments, which score highly
        on a question echoing their section title while saying nothing.
        """
        if not chunks:
            return []

        candidates = [c for c in chunks if c.score >= self.settings.min_score_threshold]
        if not candidates:
            return []

        terms = _key_terms(question)
        if terms:
            candidates = [c for c in candidates if _term_overlap(c.text, terms) > 0]
            if not candidates:
                return []

        with_substance = [c for c in candidates if _has_substance(c.text)]
        if not with_substance:
            return []

        # Passages beyond the top few add noise rather than answer.
        return with_substance[: self.settings.max_answer_passages]

    @staticmethod
    def _clean(text: str) -> str:
        """Collapse the layout whitespace that PDF extraction leaves behind.

        Only whitespace is touched: every word, acronym, tag and hex value
        is reproduced exactly as extracted.
        """
        return _WHITESPACE.sub(" ", text).strip()


_instance: AnswerGenerator | None = None


def get_answer_generator() -> AnswerGenerator:
    global _instance
    if _instance is None:
        _instance = AnswerGenerator()
    return _instance
