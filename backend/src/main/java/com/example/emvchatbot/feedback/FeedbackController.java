package com.example.emvchatbot.feedback;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class FeedbackController {

    private final FeedbackService feedbackService;

    @PostMapping("/api/messages/{messageId}/feedback")
    public ResponseEntity<FeedbackDto> submit(
            @AuthenticationPrincipal UserDetails user,
            @PathVariable String messageId,
            @RequestBody SubmitFeedbackRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(feedbackService.submit(user.getUsername(), messageId, req));
    }

    @GetMapping("/api/admin/feedback")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<FeedbackDto>> listAll() {
        return ResponseEntity.ok(feedbackService.listAll());
    }
}
