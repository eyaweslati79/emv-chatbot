package com.example.emvchatbot.ai;

import com.example.emvchatbot.message.Citation;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.List;

/**
 * Sprint 02 real RAG implementation via FastAPI AI Service.
 * Replaces MockAiServiceClient: calls /answer endpoint for grounded answers with citations.
 */
@Slf4j
@Service
@org.springframework.context.annotation.Primary
public class RagAiServiceClient implements AiServiceClient {

    private final RestTemplate restTemplate;
    private final String aiServiceUrl;
    private final ObjectMapper objectMapper;

    public RagAiServiceClient(
            RestTemplate restTemplate,
            @Value("${ai-service.url:http://localhost:8000}") String aiServiceUrl,
            ObjectMapper objectMapper) {
        this.restTemplate = restTemplate;
        this.aiServiceUrl = aiServiceUrl;
        this.objectMapper = objectMapper;
    }

    @Override
    public AiResponse ask(String question, String bookFilter) {
        return ask(question, bookFilter, new ArrayList<>());
    }

    @Override
    public AiResponse ask(String question, String bookFilter, List<ConversationTurn> conversationHistory) {
        try {
            String url = aiServiceUrl + "/answer";
            String requestBody = buildRequestBody(question, bookFilter, conversationHistory);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);

            HttpEntity<String> request = new HttpEntity<>(requestBody, headers);
            String response = restTemplate.postForObject(url, request, String.class);

            return parseResponse(response);
        } catch (RestClientException | IllegalArgumentException e) {
            log.error("Error calling AI service /answer endpoint: {}", e.getMessage(), e);
            return fallbackResponse(question);
        }
    }

    private String buildRequestBody(String question, String bookFilter, List<ConversationTurn> conversationHistory) {
        try {
            return objectMapper.writeValueAsString(new java.util.HashMap<String, Object>() {{
                put("question", question);
                put("bookFilter", bookFilter);
                put("topK", 5);
                put("conversationHistory", conversationHistory);
            }});
        } catch (Exception e) {
            throw new IllegalArgumentException("Failed to build request body", e);
        }
    }

    private AiResponse parseResponse(String jsonResponse) {
        try {
            JsonNode root = objectMapper.readTree(jsonResponse);
            String answer = root.get("answer").asText();

            List<Citation> citations = new ArrayList<>();
            JsonNode citationsNode = root.get("citations");
            if (citationsNode.isArray()) {
                for (JsonNode citNode : citationsNode) {
                    Citation citation = Citation.builder()
                            .documentTitle(citNode.get("documentTitle").asText())
                            .book(citNode.get("book").asText())
                            .section(citNode.get("section").isNull() ? null : citNode.get("section").asText())
                            .page(citNode.get("page").isNull() ? null : citNode.get("page").asInt())
                            .excerpt(citNode.get("excerpt").asText())
                            .score(citNode.get("score").asDouble())
                            .build();
                    citations.add(citation);
                }
            }

            return new AiResponse(answer, citations);
        } catch (Exception e) {
            log.error("Error parsing AI service response: {}", e.getMessage(), e);
            throw new IllegalArgumentException("Failed to parse AI service response", e);
        }
    }

    private AiResponse fallbackResponse(String question) {
        Citation fallback = Citation.builder()
                .documentTitle("AI Service Unavailable")
                .book("N/A")
                .section("Error")
                .page(0)
                .excerpt("The AI service is currently unavailable. Please try again later.")
                .score(0.0)
                .build();

        return new AiResponse(
                "I apologize, but the AI service is currently unavailable. " +
                "Please ensure the FastAPI service is running at " + aiServiceUrl,
                List.of(fallback)
        );
    }
}
