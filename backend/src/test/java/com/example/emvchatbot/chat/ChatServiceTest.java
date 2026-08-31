package com.example.emvchatbot.chat;

import com.example.emvchatbot.ai.AiServiceClient;
import com.example.emvchatbot.conversation.Conversation;
import com.example.emvchatbot.conversation.ConversationRepository;
import com.example.emvchatbot.document.DocumentService;
import com.example.emvchatbot.document.DocumentStatus;
import com.example.emvchatbot.document.EmvDocument;
import com.example.emvchatbot.message.Message;
import com.example.emvchatbot.message.MessageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class ChatServiceTest {

    private AiServiceClient aiClient;
    private ConversationRepository conversationRepository;
    private MessageService messageService;
    private DocumentService documentService;
    private ChatService chatService;

    private static final String USER = "user@example.com";

    @BeforeEach
    void setUp() {
        aiClient = mock(AiServiceClient.class);
        conversationRepository = mock(ConversationRepository.class);
        messageService = mock(MessageService.class);
        documentService = mock(DocumentService.class);
        chatService = new ChatService(aiClient, conversationRepository, messageService, documentService);

        Conversation conv = Conversation.builder().id("conv-1").build();
        when(conversationRepository.findById("conv-1")).thenReturn(Optional.of(conv));
        when(messageService.save(any(Message.class))).thenAnswer(inv -> {
            Message m = inv.getArgument(0);
            m.setId("msg-1");
            return m;
        });
        when(messageService.getMessages("conv-1")).thenReturn(List.of());
    }

    private AskRequest request() {
        AskRequest req = new AskRequest();
        req.setConversationId("conv-1");
        req.setQuestion("What is SDA?");
        req.setDocumentId("doc-1");
        return req;
    }

    private EmvDocument document(DocumentStatus status) {
        return EmvDocument.builder().id("doc-1").title("My Spec").status(status).build();
    }

    @Test
    void theQuestionIsSentToTheAiServiceScopedToTheSelectedDocument() {
        when(documentService.findOwned("doc-1", USER, false)).thenReturn(document(DocumentStatus.INDEXED));
        when(aiClient.ask(anyString(), anyString(), any()))
                .thenReturn(new AiServiceClient.AiResponse("Answer from the document:", List.of()));

        chatService.ask(USER, false, request());

        ArgumentCaptor<String> documentId = ArgumentCaptor.forClass(String.class);
        verify(aiClient).ask(eq("What is SDA?"), documentId.capture(), any());
        assertThat(documentId.getValue()).isEqualTo("doc-1");
    }

    @Test
    void askingAboutADocumentThatIsNotIndexedIsRefused() {
        when(documentService.findOwned("doc-1", USER, false)).thenReturn(document(DocumentStatus.UPLOADED));

        assertThatThrownBy(() -> chatService.ask(USER, false, request()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("not indexed");

        verifyNoInteractions(aiClient);
    }

    @Test
    void ownershipIsCheckedBeforeTheAiServiceIsCalled() {
        when(documentService.findOwned("doc-1", USER, false))
                .thenThrow(new IllegalArgumentException("Document not found: doc-1"));

        assertThatThrownBy(() -> chatService.ask(USER, false, request()))
                .isInstanceOf(IllegalArgumentException.class);

        verifyNoInteractions(aiClient);
    }

    @Test
    void bothTheQuestionAndTheAnswerArePersisted() {
        when(documentService.findOwned("doc-1", USER, false)).thenReturn(document(DocumentStatus.INDEXED));
        when(aiClient.ask(anyString(), anyString(), any()))
                .thenReturn(new AiServiceClient.AiResponse("Answer from the document:", List.of()));

        AskResponse response = chatService.ask(USER, false, request());

        ArgumentCaptor<Message> saved = ArgumentCaptor.forClass(Message.class);
        verify(messageService, times(2)).save(saved.capture());
        assertThat(saved.getAllValues()).extracting(Message::getRole).containsExactly("USER", "ASSISTANT");
        assertThat(response.getAnswer()).isEqualTo("Answer from the document:");
    }
}
