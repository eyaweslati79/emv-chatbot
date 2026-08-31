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
    /** The page number the document prints on itself, which differs from
     *  the physical PDF page because of front matter. */
    private String printedPage;
    private String excerpt;
    private Double score;
}
