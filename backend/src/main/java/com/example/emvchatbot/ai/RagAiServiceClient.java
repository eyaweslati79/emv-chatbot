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
import java.util.HashMap;
import java.util.List;
import java.util.Map;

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
    public AiResponse ask(String question, String documentId) {
        return ask(question, documentId, new ArrayList<>());
    }

    @Override
    public AiResponse ask(String question, String documentId, List<ConversationTurn> conversationHistory) {
        try {
            String url = aiServiceUrl + "/answer";
            String requestBody = buildRequestBody(question, documentId, conversationHistory);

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

    private String buildRequestBody(String question, String documentId, List<ConversationTurn> conversationHistory) {
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("question", question);
            body.put("documentId", documentId);
            body.put("topK", 5);
            body.put("conversationHistory", conversationHistory);
            return objectMapper.writeValueAsString(body);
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
                            .documentId(text(citNode, "documentId"))
                            .documentTitle(text(citNode, "documentTitle"))
                            .originalFileName(text(citNode, "originalFileName"))
                            .section(text(citNode, "section"))
                            .page(citNode.path("page").isNull() ? null : citNode.path("page").asInt())
                            .printedPage(text(citNode, "printedPage"))
                            .excerpt(text(citNode, "excerpt"))
                            .score(citNode.path("score").asDouble())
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

    /** Reads a nullable string field without assuming it is present. */
    private static String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isMissingNode() || value.isNull() ? null : value.asText();
    }

    /**
     * Returned when the AI service cannot be reached. No citation is
     * attached: inventing one would present a service outage as if it were
     * content found in the user's document.
     */
    private AiResponse fallbackResponse(String question) {
        return new AiResponse(
                "The assistant is temporarily unavailable, so this question could not be "
                        + "answered from your document. Please try again shortly.",
                List.of()
        );
    }
}
