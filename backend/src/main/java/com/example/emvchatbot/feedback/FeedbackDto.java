package com.example.emvchatbot.feedback;

import lombok.*;
import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FeedbackDto {
    private String id;
    private String messageId;
    private String userId;
    private boolean liked;
    private FeedbackCategory category;
    private String comment;
    private Instant createdAt;
}
