import json
from typing import TypedDict

from app.config import get_settings
from app.models.search_models import SearchResultItem


class ConversationTurn(TypedDict):
    role: str
    content: str


def _build_context(chunks: list[SearchResultItem]) -> str:
    """Format search results as context for the LLM."""
    lines = ["Context from documents:\n"]
    for i, chunk in enumerate(chunks, 1):
        lines.append(
            f"[{i}] {chunk.documentTitle} (Book: {chunk.book}, Page: {chunk.page})"
        )
        if chunk.section:
            lines.append(f"    Section: {chunk.section}")
        lines.append(f"    {chunk.text[:300]}...")
        lines.append("")
    return "\n".join(lines)


def _extract_citation_indices(answer: str) -> set[int]:
    """Extract citation numbers referenced in the answer (e.g., [1], [2])."""
    indices = set()
    import re

    for match in re.finditer(r"\[(\d+)\]", answer):
        idx = int(match.group(1))
        if idx > 0:
            indices.add(idx)
    return indices


class AnswerGenerator:
    def __init__(self):
        self.settings = get_settings()
        self.llm_provider = self.settings.llm_provider

        if self.llm_provider == "openai":
            try:
                import openai

                self.openai_client = openai.OpenAI(api_key=self.settings.openai_api_key)
            except Exception:
                self.openai_client = None
        else:
            self.openai_client = None

    def generate_answer(
        self,
        question: str,
        chunks: list[SearchResultItem],
        conversation_history: list[ConversationTurn] | None = None,
    ) -> tuple[str, list[SearchResultItem]]:
        """Generate an answer grounded in search results.

        Returns (answer_text, cited_chunks).
        """
        if not chunks:
            return "No relevant documents found.", []

        context = _build_context(chunks)

        if self.llm_provider == "openai" and self.openai_client:
            answer = self._generate_with_openai(question, context, conversation_history)
        else:
            answer = self._generate_extractive(question, chunks)

        citation_indices = _extract_citation_indices(answer)
        cited_chunks = [chunks[i - 1] for i in citation_indices if 0 < i <= len(chunks)]

        return answer, cited_chunks

    def _generate_with_openai(
        self,
        question: str,
        context: str,
        conversation_history: list[ConversationTurn] | None = None,
    ) -> str:
        """Generate answer using OpenAI API."""
        try:
            messages = []

            if conversation_history:
                for turn in conversation_history:
                    messages.append({"role": turn["role"], "content": turn["content"]})

            system_prompt = (
                "You are an expert on EMV payment card specifications. "
                "Answer the user's question using ONLY the provided context. "
                "Cite your sources using [1], [2], etc. for each chunk reference. "
                "Be precise and technical."
            )

            messages.append({"role": "user", "content": f"{context}\n\nQuestion: {question}"})

            response = self.openai_client.chat.completions.create(
                model=self.settings.openai_model,
                messages=[{"role": "system", "content": system_prompt}] + messages,
                temperature=0.2,
                max_tokens=500,
            )
            return response.choices[0].message.content
        except Exception as e:
            return f"Error generating answer: {str(e)}"

    def _generate_extractive(self, question: str, chunks: list[SearchResultItem]) -> str:
        """Generate answer by extracting and reformatting the top chunk."""
        if not chunks:
            return "No answer found."

        top_chunk = chunks[0]
        excerpt = top_chunk.text[:400]

        if len(top_chunk.text) > 400:
            excerpt += "..."

        answer_parts = [
            f"Based on {top_chunk.documentTitle}:\n\n",
            excerpt,
            f"\n\n[1] {top_chunk.documentTitle}",
        ]

        if top_chunk.section:
            answer_parts.append(f", Section: {top_chunk.section}")

        answer_parts.append(f", Page {top_chunk.page}")

        return "".join(answer_parts)


_instance: AnswerGenerator | None = None


def get_answer_generator() -> AnswerGenerator:
    global _instance
    if _instance is None:
        _instance = AnswerGenerator()
    return _instance
