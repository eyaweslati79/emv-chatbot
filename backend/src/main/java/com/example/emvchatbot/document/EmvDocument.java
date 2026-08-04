package com.example.emvchatbot.document;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.Instant;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Document(collection = "documents")
public class EmvDocument {

    @Id
    private String id;

    private String title;

    /** e.g. "Book 2", "Book 3" */
    private String book;

    /** e.g. "contact", "contactless" */
    private String technology;

    private String version;
    private String fileName;
    private Long fileSizeBytes;
    private DocumentStatus status;
    private Integer chunkCount;
    private Instant uploadedAt;
    private Instant indexedAt;
}
