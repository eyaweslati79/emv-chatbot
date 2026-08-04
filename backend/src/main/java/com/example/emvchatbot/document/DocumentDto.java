package com.example.emvchatbot.document;

import lombok.*;
import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DocumentDto {
    private String id;
    private String title;
    private String book;
    private String technology;
    private String version;
    private String fileName;
    private Long fileSizeBytes;
    private DocumentStatus status;
    private Integer chunkCount;
    private Instant uploadedAt;
    private Instant indexedAt;
}
