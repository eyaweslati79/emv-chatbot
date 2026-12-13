package com.example.emvchatbot.conversation;

import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface ConversationRepository extends MongoRepository<Conversation, String> {
    List<Conversation> findByUserIdOrderByUpdatedAtDesc(String userId);
    long countByUserId(String userId);

    void deleteAllByUserId(String userId);
}
