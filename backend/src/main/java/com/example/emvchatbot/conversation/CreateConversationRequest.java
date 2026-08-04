package com.example.emvchatbot.conversation;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class CreateConversationRequest {
    @NotBlank(message = "Title is required")
    private String title;
}
