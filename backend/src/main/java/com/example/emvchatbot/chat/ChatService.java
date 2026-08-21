package com.example.emvchatbot.chat;

import com.example.emvchatbot.ai.AiServiceClient;
import com.example.emvchatbot.conversation.Conversation;
import com.example.emvchatbot.conversation.ConversationRepository;
import com.example.emvchatbot.message.Message;
import com.example.emvchatbot.message.MessageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class ChatService {

    private final AiServiceClient aiServiceClient;
    private final ConversationRepository conversationRepository;
    private final MessageService messageService;

    public AskResponse ask(String userEmail, AskRequest req) {
        // Verify conversation exists (ownership is enforced by ConversationService when fetching)
        Conversation conv = conversationRepository.findById(req.getConversationId())
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));

        // Persist the user message
        messageService.save(Message.builder()
                .conversationId(conv.getId())
                .role("USER")
                .content(req.getQuestion())
                .createdAt(Instant.now())
                .build());

        // Build conversation history from previous messages (for multi-turn context)
        var conversationHistory = messageService.getMessages(conv.getId()).stream()
                .map(m -> new AiServiceClient.ConversationTurn(m.getRole(), m.getContent()))
                .toList();

        // Call AI with conversation history
        AiServiceClient.AiResponse aiResponse =
                aiServiceClient.ask(req.getQuestion(), req.getBookFilter(), conversationHistory);

        // Persist the assistant message
        Message assistantMsg = messageService.save(Message.builder()
                .conversationId(conv.getId())
                .role("ASSISTANT")
                .content(aiResponse.answer())
                .citations(aiResponse.citations())
                .createdAt(Instant.now())
                .build());

        // Touch updatedAt on conversation
        conv.setUpdatedAt(Instant.now());
        conversationRepository.save(conv);

        return AskResponse.builder()
                .messageId(assistantMsg.getId())
                .answer(aiResponse.answer())
                .citations(aiResponse.citations())
                .build();
    }
}
