package com.example.emvchatbot.message;

import lombok.*;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Citation {
    private String documentId;
    private String documentTitle;
    private String originalFileName;
    private String section;
    private Integer page;
    private String excerpt;
    private Double score;
}
