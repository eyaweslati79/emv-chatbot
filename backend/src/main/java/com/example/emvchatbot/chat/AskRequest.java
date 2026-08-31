package com.example.emvchatbot.chat;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class AskRequest {
    @NotNull(message = "conversationId is required")
    private String conversationId;

    @NotBlank(message = "question is required")
    private String question;

    /** The uploaded document the question is about. Answers come only from it. */
    @NotBlank(message = "documentId is required")
    private String documentId;
}
