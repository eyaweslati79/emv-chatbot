package com.example.emvchatbot.profile;

import com.example.emvchatbot.conversation.Conversation;
import com.example.emvchatbot.conversation.ConversationRepository;
import com.example.emvchatbot.document.DocumentRepository;
import com.example.emvchatbot.document.DocumentService;
import com.example.emvchatbot.document.EmvDocument;
import com.example.emvchatbot.feedback.FeedbackRepository;
import com.example.emvchatbot.message.MessageRepository;
import com.example.emvchatbot.security.JwtUtil;
import com.example.emvchatbot.user.User;
import com.example.emvchatbot.user.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProfileService {

    private final UserRepository userRepository;
    private final DocumentRepository documentRepository;
    private final DocumentService documentService;
    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final FeedbackRepository feedbackRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public ProfileDto getProfile(String email) {
        return toDto(getUser(email), null);
    }

    /**
     * Updates the user's name and email.
     *
     * <p>Changing the email has two knock-on effects, both handled here:
     * the caller's JWT carries the old email as its subject and so stops
     * working (a replacement is returned), and documents are scoped by
     * the uploader's email rather than their id, so those records have to
     * follow the user or they would no longer be visible to their owner.
     */
    public ProfileDto updateProfile(String email, UpdateProfileRequest request) {
        User user = getUser(email);
        String newEmail = request.getEmail().trim();
        boolean emailChanged = !newEmail.equals(user.getEmail());

        if (emailChanged && userRepository.existsByEmail(newEmail)) {
            throw new IllegalStateException("Email already in use");
        }

        user.setFirstName(request.getFirstName().trim());
        user.setLastName(request.getLastName().trim());
        user.setEmail(newEmail);
        userRepository.save(user);

        String reissuedToken = null;
        if (emailChanged) {
            reassignDocuments(email, newEmail);
            reissuedToken = jwtUtil.generateToken(newEmail);
        }
        return toDto(user, reissuedToken);
    }

    public void changePassword(String email, ChangePasswordRequest request) {
        User user = getUser(email);
        requireCurrentPassword(user, request.getCurrentPassword());

        if (passwordEncoder.matches(request.getNewPassword(), user.getPassword())) {
            throw new IllegalArgumentException("The new password must be different from the current one.");
        }

        user.setPassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
    }

    /**
     * Deletes the account and everything attached to it: uploaded PDFs
     * (file and vectors included), conversations with their messages, and
     * feedback. Nothing is left pointing at a user that no longer exists.
     */
    public void deleteAccount(String email, DeleteAccountRequest request) {
        User user = getUser(email);
        requireCurrentPassword(user, request.getCurrentPassword());

        // Routed through DocumentService so the stored PDF and the
        // document's vectors in Qdrant go too, not just the Mongo record.
        // One document failing to clean up must not strand the account
        // half-deleted, so each is attempted independently.
        for (EmvDocument document : documentRepository.findByUploadedByOrderByUploadedAtDesc(email)) {
            try {
                documentService.delete(document.getId(), email, false);
            } catch (RuntimeException e) {
                log.warn("Could not fully delete document {} while deleting account {}: {}",
                        document.getId(), email, e.getMessage());
            }
        }

        // Messages are keyed on their conversation, not on the user, so
        // they have to be cleared per conversation before the
        // conversations themselves are removed.
        List<Conversation> conversations =
                conversationRepository.findByUserIdOrderByUpdatedAtDesc(user.getId());
        for (Conversation conversation : conversations) {
            messageRepository.deleteAllByConversationId(conversation.getId());
        }
        conversationRepository.deleteAllByUserId(user.getId());
        feedbackRepository.deleteAllByUserId(user.getId());

        userRepository.delete(user);
        log.info("Deleted account {} with {} conversation(s)", email, conversations.size());
    }

    /** Documents are scoped by uploader email, so they move with a renamed account. */
    private void reassignDocuments(String oldEmail, String newEmail) {
        List<EmvDocument> documents = documentRepository.findByUploadedByOrderByUploadedAtDesc(oldEmail);
        for (EmvDocument document : documents) {
            document.setUploadedBy(newEmail);
        }
        if (!documents.isEmpty()) {
            documentRepository.saveAll(documents);
        }
    }

    private void requireCurrentPassword(User user, String currentPassword) {
        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + email));
    }

    private ProfileDto toDto(User user, String token) {
        return ProfileDto.builder()
                .id(user.getId())
                .email(user.getEmail())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .role(user.getRole())
                .createdAt(user.getCreatedAt())
                .documentCount(documentRepository.countByUploadedBy(user.getEmail()))
                .conversationCount(conversationRepository.countByUserId(user.getId()))
                .token(token)
                .build();
    }
}
