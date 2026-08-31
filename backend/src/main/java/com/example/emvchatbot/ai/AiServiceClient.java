package com.example.emvchatbot.ai;

import com.example.emvchatbot.message.Citation;
import java.util.List;

/** Single extension point for AI responses. Sprint 01: mocked. Sprint 02: real RAG over FastAPI. */
public interface AiServiceClient {

    record AiResponse(String answer, List<Citation> citations) {}

    record ConversationTurn(String role, String content) {}

    /** Answers strictly from the given uploaded document. */
    AiResponse ask(String question, String documentId);

    default AiResponse ask(String question, String documentId, List<ConversationTurn> conversationHistory) {
        // Default ignores history for backward compatibility.
        return ask(question, documentId);
    }
}
