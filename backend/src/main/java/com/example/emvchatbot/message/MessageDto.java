package com.example.emvchatbot.message;

import lombok.*;
import java.time.Instant;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MessageDto {
    private String id;
    private String conversationId;
    private String role;
    private String content;
    private List<Citation> citations;
    private Instant createdAt;
}
