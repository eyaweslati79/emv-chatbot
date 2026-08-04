package com.example.emvchatbot.feedback;

import lombok.Data;

@Data
public class SubmitFeedbackRequest {
    private boolean liked;
    private FeedbackCategory category;
    private String comment;
}
