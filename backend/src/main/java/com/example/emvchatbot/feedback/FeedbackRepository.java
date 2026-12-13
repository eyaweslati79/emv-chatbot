package com.example.emvchatbot.feedback;

import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface FeedbackRepository extends MongoRepository<Feedback, String> {
    List<Feedback> findAllByOrderByCreatedAtDesc();
    boolean existsByMessageIdAndUserId(String messageId, String userId);

    void deleteAllByUserId(String userId);
}
