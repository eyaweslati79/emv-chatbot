package com.example.emvchatbot.conversation;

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
public class ConversationService {

    private final ConversationRepository conversationRepository;
    private final UserRepository userRepository;

    public List<ConversationDto> listConversations(String email) {
        User user = getUser(email);
        return conversationRepository.findByUserIdOrderByUpdatedAtDesc(user.getId())
                .stream().map(this::toDto).collect(Collectors.toList());
    }

    public ConversationDto createConversation(String email, CreateConversationRequest req) {
        User user = getUser(email);
        Conversation conv = Conversation.builder()
                .userId(user.getId())
                .title(req.getTitle())
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
        return toDto(conversationRepository.save(conv));
    }

    public ConversationDto renameConversation(String email, String id, RenameConversationRequest req) {
        Conversation conv = getOwned(email, id);
        conv.setTitle(req.getTitle());
        conv.setUpdatedAt(Instant.now());
        return toDto(conversationRepository.save(conv));
    }

    public void deleteConversation(String email, String id) {
        conversationRepository.delete(getOwned(email, id));
    }

    /** Package-visible: used by ConversationController to enforce ownership before listing messages */
    public Conversation getOwned(String email, String id) {
        User user = getUser(email);
        Conversation conv = conversationRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        if (!conv.getUserId().equals(user.getId())) {
            throw new IllegalArgumentException("Conversation not found");
        }
        return conv;
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + email));
    }

    private ConversationDto toDto(Conversation c) {
        return ConversationDto.builder()
                .id(c.getId())
                .title(c.getTitle())
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .build();
    }
}
