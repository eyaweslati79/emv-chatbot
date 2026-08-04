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

    /** Optional: "Book 2", "Book 3", or null for all books */
    private String bookFilter;
}
