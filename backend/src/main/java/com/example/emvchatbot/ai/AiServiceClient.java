package com.example.emvchatbot.ai;

import com.example.emvchatbot.message.Citation;
import java.util.List;

/** Single extension point for AI responses. Sprint 01: mocked. Sprint 02: real RAG over FastAPI. */
public interface AiServiceClient {

    record AiResponse(String answer, List<Citation> citations) {}

    AiResponse ask(String question, String bookFilter);
}
