package com.example.emvchatbot.ai;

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

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.Map;

/**
 * Drives indexing on the FastAPI AI service: extraction, chunking,
 * embeddings and vector storage for one uploaded PDF.
 */
@Slf4j
@Service
public class DocumentIngestionClient {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final String aiServiceUrl;

    public DocumentIngestionClient(
            RestTemplate restTemplate,
            ObjectMapper objectMapper,
            @Value("${ai-service.url:http://localhost:8000}") String aiServiceUrl) {
        this.restTemplate = restTemplate;
        this.objectMapper = objectMapper;
        this.aiServiceUrl = aiServiceUrl;
    }

    /**
     * Indexes the stored PDF and returns how many chunks were stored.
     *
     * @throws IllegalStateException if the file is missing or the AI service fails.
     */
    public int ingest(String documentId, String title, String originalFileName,
                      String version, String filePath) {
        if (filePath == null || filePath.isBlank()) {
            throw new IllegalStateException("Document has no stored file to index.");
        }

        Path path = Path.of(filePath).toAbsolutePath().normalize();
        if (!Files.isRegularFile(path)) {
            throw new IllegalStateException("Stored PDF not found: " + path);
        }

        Map<String, Object> body = new HashMap<>();
        body.put("documentId", documentId);
        body.put("documentTitle", title);
        body.put("originalFileName", originalFileName);
        body.put("version", version);
        body.put("filePath", path.toString().replace('\\', '/'));

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<String> request = new HttpEntity<>(objectMapper.writeValueAsString(body), headers);

            String response = restTemplate.postForObject(aiServiceUrl + "/ingest", request, String.class);
            JsonNode root = objectMapper.readTree(response);
            return root.path("chunkCount").asInt();
        } catch (RestClientException e) {
            log.error("AI service ingestion failed for {}: {}", documentId, e.getMessage(), e);
            throw new IllegalStateException("AI service ingestion failed: " + e.getMessage(), e);
        } catch (Exception e) {
            log.error("Could not parse ingestion response for {}: {}", documentId, e.getMessage(), e);
            throw new IllegalStateException("Could not parse ingestion response: " + e.getMessage(), e);
        }
    }

    /**
     * Drops a document's vectors. Failures are logged, not raised: the
     * MongoDB record should still be deletable if the AI service is down.
     */
    public void deleteQuietly(String documentId) {
        try {
            restTemplate.delete(aiServiceUrl + "/documents/{id}", documentId);
        } catch (RestClientException e) {
            log.warn("Could not delete vectors for {}: {}", documentId, e.getMessage());
        }
    }
}
