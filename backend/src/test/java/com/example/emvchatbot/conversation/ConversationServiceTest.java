package com.example.emvchatbot.conversation;

import com.example.emvchatbot.user.User;
import com.example.emvchatbot.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ConversationServiceTest {

    @Mock ConversationRepository conversationRepository;
    @Mock UserRepository userRepository;

    @InjectMocks ConversationService conversationService;

    private User mockUser() {
        return User.builder().id("u1").email("test@example.com").build();
    }

    @Test
    void createConversation_savesAndReturnsDto() {
        when(userRepository.findByEmail("test@example.com")).thenReturn(Optional.of(mockUser()));
        when(conversationRepository.save(any())).thenAnswer(inv -> {
            Conversation c = inv.getArgument(0);
            c.setId("conv1");
            return c;
        });

        CreateConversationRequest req = new CreateConversationRequest();
        req.setTitle("My Test Conv");

        ConversationDto dto = conversationService.createConversation("test@example.com", req);

        assertThat(dto.getId()).isEqualTo("conv1");
        assertThat(dto.getTitle()).isEqualTo("My Test Conv");
    }

    @Test
    void listConversations_returnsUserConversations() {
        User user = mockUser();
        when(userRepository.findByEmail("test@example.com")).thenReturn(Optional.of(user));
        Conversation c = Conversation.builder()
                .id("c1").userId("u1").title("Conv 1")
                .createdAt(Instant.now()).updatedAt(Instant.now()).build();
        when(conversationRepository.findByUserIdOrderByUpdatedAtDesc("u1")).thenReturn(List.of(c));

        List<ConversationDto> list = conversationService.listConversations("test@example.com");

        assertThat(list).hasSize(1);
        assertThat(list.get(0).getTitle()).isEqualTo("Conv 1");
    }

    @Test
    void getOwned_wrongUser_throwsIllegalArgument() {
        User user = mockUser();
        when(userRepository.findByEmail("test@example.com")).thenReturn(Optional.of(user));
        Conversation c = Conversation.builder()
                .id("c99").userId("other-user").title("Not mine")
                .createdAt(Instant.now()).updatedAt(Instant.now()).build();
        when(conversationRepository.findById("c99")).thenReturn(Optional.of(c));

        assertThatThrownBy(() -> conversationService.getOwned("test@example.com", "c99"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
