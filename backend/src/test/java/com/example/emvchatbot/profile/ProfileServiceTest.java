package com.example.emvchatbot.profile;

import com.example.emvchatbot.conversation.Conversation;
import com.example.emvchatbot.conversation.ConversationRepository;
import com.example.emvchatbot.document.DocumentRepository;
import com.example.emvchatbot.document.DocumentService;
import com.example.emvchatbot.document.EmvDocument;
import com.example.emvchatbot.feedback.FeedbackRepository;
import com.example.emvchatbot.message.MessageRepository;
import com.example.emvchatbot.security.JwtUtil;
import com.example.emvchatbot.user.Role;
import com.example.emvchatbot.user.User;
import com.example.emvchatbot.user.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProfileServiceTest {

    private static final String EMAIL = "alice@example.com";

    @Mock UserRepository userRepository;
    @Mock DocumentRepository documentRepository;
    @Mock DocumentService documentService;
    @Mock ConversationRepository conversationRepository;
    @Mock MessageRepository messageRepository;
    @Mock FeedbackRepository feedbackRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtUtil jwtUtil;

    @InjectMocks ProfileService profileService;

    private User user;

    @BeforeEach
    void setUp() {
        user = User.builder()
                .id("u1").email(EMAIL).password("hashed")
                .firstName("Alice").lastName("Doe").role(Role.USER)
                .createdAt(Instant.parse("2026-01-01T00:00:00Z"))
                .build();
        when(userRepository.findByEmail(EMAIL)).thenReturn(Optional.of(user));
        when(userRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(documentRepository.findByUploadedByOrderByUploadedAtDesc(anyString())).thenReturn(List.of());
        when(conversationRepository.findByUserIdOrderByUpdatedAtDesc(anyString())).thenReturn(List.of());
    }

    @Test
    void getProfile_returnsUserDetailsAndAttachedDataCounts() {
        when(documentRepository.countByUploadedBy(EMAIL)).thenReturn(3L);
        when(conversationRepository.countByUserId("u1")).thenReturn(5L);

        ProfileDto profile = profileService.getProfile(EMAIL);

        assertThat(profile.getEmail()).isEqualTo(EMAIL);
        assertThat(profile.getFirstName()).isEqualTo("Alice");
        assertThat(profile.getRole()).isEqualTo(Role.USER);
        assertThat(profile.getDocumentCount()).isEqualTo(3L);
        assertThat(profile.getConversationCount()).isEqualTo(5L);
        // No token is re-issued by a plain read.
        assertThat(profile.getToken()).isNull();
    }

    @Test
    void updateProfile_nameOnly_savesAndReissuesNoToken() {
        UpdateProfileRequest request = updateRequest("Alicia", "Doe", EMAIL);

        ProfileDto profile = profileService.updateProfile(EMAIL, request);

        assertThat(profile.getFirstName()).isEqualTo("Alicia");
        assertThat(profile.getToken()).isNull();
        verify(userRepository).save(user);
    }

    @Test
    void updateProfile_newEmail_reissuesTokenAndMovesDocuments() {
        EmvDocument document = EmvDocument.builder().id("d1").uploadedBy(EMAIL).build();
        when(documentRepository.findByUploadedByOrderByUploadedAtDesc(EMAIL)).thenReturn(List.of(document));
        when(userRepository.existsByEmail("new@example.com")).thenReturn(false);
        when(jwtUtil.generateToken("new@example.com")).thenReturn("fresh-token");

        ProfileDto profile = profileService.updateProfile(EMAIL, updateRequest("Alice", "Doe", "new@example.com"));

        // The old JWT carries the old email as its subject, so it is dead.
        assertThat(profile.getToken()).isEqualTo("fresh-token");
        assertThat(profile.getEmail()).isEqualTo("new@example.com");
        // Documents are scoped by uploader email, so they must follow the user.
        assertThat(document.getUploadedBy()).isEqualTo("new@example.com");
        verify(documentRepository).saveAll(List.of(document));
    }

    @Test
    void updateProfile_emailTakenByAnotherUser_isRejected() {
        when(userRepository.existsByEmail("taken@example.com")).thenReturn(true);

        assertThatThrownBy(() ->
                profileService.updateProfile(EMAIL, updateRequest("Alice", "Doe", "taken@example.com")))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Email already in use");

        verify(userRepository, never()).save(any());
    }

    @Test
    void changePassword_withCorrectCurrentPassword_storesEncodedNewPassword() {
        when(passwordEncoder.matches("current-pass", "hashed")).thenReturn(true);
        when(passwordEncoder.matches("new-password", "hashed")).thenReturn(false);
        when(passwordEncoder.encode("new-password")).thenReturn("new-hash");

        profileService.changePassword(EMAIL, passwordRequest("current-pass", "new-password"));

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(saved.capture());
        assertThat(saved.getValue().getPassword()).isEqualTo("new-hash");
    }

    @Test
    void changePassword_withWrongCurrentPassword_isRejected() {
        when(passwordEncoder.matches("wrong", "hashed")).thenReturn(false);

        assertThatThrownBy(() -> profileService.changePassword(EMAIL, passwordRequest("wrong", "new-password")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Current password is incorrect");

        verify(userRepository, never()).save(any());
    }

    @Test
    void changePassword_reusingTheSamePassword_isRejected() {
        when(passwordEncoder.matches("current-pass", "hashed")).thenReturn(true);

        assertThatThrownBy(() -> profileService.changePassword(EMAIL, passwordRequest("current-pass", "current-pass")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("must be different");

        verify(userRepository, never()).save(any());
    }

    @Test
    void deleteAccount_removesDocumentsConversationsMessagesFeedbackAndUser() {
        when(passwordEncoder.matches("current-pass", "hashed")).thenReturn(true);
        EmvDocument document = EmvDocument.builder().id("d1").uploadedBy(EMAIL).build();
        when(documentRepository.findByUploadedByOrderByUploadedAtDesc(EMAIL)).thenReturn(List.of(document));
        Conversation conversation = Conversation.builder().id("c1").userId("u1").build();
        when(conversationRepository.findByUserIdOrderByUpdatedAtDesc("u1")).thenReturn(List.of(conversation));

        profileService.deleteAccount(EMAIL, deleteRequest("current-pass"));

        // Goes through DocumentService so the PDF file and the Qdrant vectors go too.
        verify(documentService).delete("d1", EMAIL, false);
        verify(messageRepository).deleteAllByConversationId("c1");
        verify(conversationRepository).deleteAllByUserId("u1");
        verify(feedbackRepository).deleteAllByUserId("u1");
        verify(userRepository).delete(user);
    }

    @Test
    void deleteAccount_withWrongPassword_keepsEverything() {
        when(passwordEncoder.matches("wrong", "hashed")).thenReturn(false);

        assertThatThrownBy(() -> profileService.deleteAccount(EMAIL, deleteRequest("wrong")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Current password is incorrect");

        verify(userRepository, never()).delete(any(User.class));
        verify(conversationRepository, never()).deleteAllByUserId(anyString());
    }

    @Test
    void deleteAccount_whenOneDocumentFailsToClean_stillDeletesTheAccount() {
        when(passwordEncoder.matches("current-pass", "hashed")).thenReturn(true);
        EmvDocument document = EmvDocument.builder().id("d1").uploadedBy(EMAIL).build();
        when(documentRepository.findByUploadedByOrderByUploadedAtDesc(EMAIL)).thenReturn(List.of(document));
        org.mockito.Mockito.doThrow(new IllegalStateException("Qdrant unreachable"))
                .when(documentService).delete("d1", EMAIL, false);

        profileService.deleteAccount(EMAIL, deleteRequest("current-pass"));

        // A stuck document must not leave the account half-deleted.
        verify(userRepository).delete(user);
    }

    private static UpdateProfileRequest updateRequest(String firstName, String lastName, String email) {
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setFirstName(firstName);
        request.setLastName(lastName);
        request.setEmail(email);
        return request;
    }

    private static ChangePasswordRequest passwordRequest(String current, String next) {
        ChangePasswordRequest request = new ChangePasswordRequest();
        request.setCurrentPassword(current);
        request.setNewPassword(next);
        return request;
    }

    private static DeleteAccountRequest deleteRequest(String current) {
        DeleteAccountRequest request = new DeleteAccountRequest();
        request.setCurrentPassword(current);
        return request;
    }
}
