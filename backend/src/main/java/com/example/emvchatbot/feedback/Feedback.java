package com.example.emvchatbot.feedback;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.Instant;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "feedback")
public class Feedback {

    @Id
    private String id;

    @Indexed
    private String messageId;

    private String userId;

    /** true = like, false = dislike */
    private boolean liked;

    private FeedbackCategory category;
    private String comment;
    private Instant createdAt;
}
