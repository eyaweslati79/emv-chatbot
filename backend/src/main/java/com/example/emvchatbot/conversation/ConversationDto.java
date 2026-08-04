package com.example.emvchatbot.conversation;

import lombok.*;
import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConversationDto {
    private String id;
    private String title;
    private Instant createdAt;
    private Instant updatedAt;
}
