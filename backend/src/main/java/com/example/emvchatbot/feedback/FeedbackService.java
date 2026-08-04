package com.example.emvchatbot.feedback;

import com.example.emvchatbot.user.User;
import com.example.emvchatbot.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FeedbackService {

    private final FeedbackRepository feedbackRepository;
    private final UserRepository userRepository;

    public FeedbackDto submit(String email, String messageId, SubmitFeedbackRequest req) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));

        if (feedbackRepository.existsByMessageIdAndUserId(messageId, user.getId())) {
            throw new IllegalStateException("You have already submitted feedback for this message");
        }

        Feedback feedback = Feedback.builder()
                .messageId(messageId)
                .userId(user.getId())
                .liked(req.isLiked())
                .category(req.getCategory())
                .comment(req.getComment())
                .createdAt(Instant.now())
                .build();

        return toDto(feedbackRepository.save(feedback));
    }

    public List<FeedbackDto> listAll() {
        return feedbackRepository.findAllByOrderByCreatedAtDesc()
                .stream().map(this::toDto).collect(Collectors.toList());
    }

    private FeedbackDto toDto(Feedback f) {
        return FeedbackDto.builder()
                .id(f.getId())
                .messageId(f.getMessageId())
                .userId(f.getUserId())
                .liked(f.isLiked())
                .category(f.getCategory())
                .comment(f.getComment())
                .createdAt(f.getCreatedAt())
                .build();
    }
}
