package com.example.emvchatbot.document;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class UploadDocumentRequest {
    @NotBlank(message = "title is required")
    private String title;

    @NotBlank(message = "book is required")
    private String book;

    private String technology;
    private String version;
    private String fileName;
    private Long fileSizeBytes;
}
