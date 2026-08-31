package com.example.emvchatbot.ai;

import com.example.emvchatbot.message.Citation;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;
import java.util.List;

/**
 * Sprint 01 mock implementation.
 * Returns a fixed answer with one citation so the full conversation/chat/citation
 * flow can be built and tested end-to-end without a real AI service.
 * Sprint 02: replace with RagAiServiceClient (HTTP call to FastAPI) — no caller changes needed.
 */
@Service
// @Primary — replaced by RagAiServiceClient in Sprint 02
public class MockAiServiceClient implements AiServiceClient {

    @Override
    public AiResponse ask(String question, String documentId) {
        Citation citation = Citation.builder()
                .documentId(documentId)
                .documentTitle("EMV Book 2 - Security and Key Management")
                .originalFileName("emv-book-2.pdf")
                .section("5 Static Data Authentication")
                .page(37)
                .excerpt("Offline static data authentication is performed by the terminal to verify " +
                         "that certain static application data stored in the card has not been altered.")
                .score(0.91)
                .build();

        return new AiResponse(
                "SDA stands for Static Data Authentication. It is used to verify static " +
                "application data stored on the card using a digital signature validated by " +
                "the terminal with the Certification Authority public key.",
                List.of(citation)
        );
    }
}
