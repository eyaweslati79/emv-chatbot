package com.example.emvchatbot.message;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.Instant;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "messages")
public class Message {

    @Id
    private String id;

    @Indexed
    private String conversationId;

    /** "USER" or "ASSISTANT" */
    private String role;

    private String content;

    /** Only populated for ASSISTANT messages */
    private List<Citation> citations;

    private Instant createdAt;
}
