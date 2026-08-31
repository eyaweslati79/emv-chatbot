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

    /** Name of the PDF as the user uploaded it. */
    private String originalFileName;

    /** Absolute path of the stored PDF on the server. */
    private String filePath;

    /** Email of the user who uploaded it; used to scope access. */
    private String uploadedBy;

    private String version;
    private Long fileSizeBytes;
    private DocumentStatus status;
    private Integer chunkCount;
    private Instant uploadedAt;
    private Instant indexedAt;

    /** Set when indexing fails, so the user learns why. */
    private String errorMessage;
}
