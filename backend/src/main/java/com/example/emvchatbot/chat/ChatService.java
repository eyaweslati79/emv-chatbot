package com.example.emvchatbot.chat;

import com.example.emvchatbot.ai.AiServiceClient;
import com.example.emvchatbot.conversation.Conversation;
import com.example.emvchatbot.conversation.ConversationRepository;
import com.example.emvchatbot.document.DocumentService;
import com.example.emvchatbot.document.DocumentStatus;
import com.example.emvchatbot.document.EmvDocument;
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
    private final DocumentService documentService;

    public AskResponse ask(String userEmail, boolean isAdmin, AskRequest req) {
        Conversation conv = conversationRepository.findById(req.getConversationId())
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));

        // The question is answered from this document only, so confirm the
        // caller owns it and that it actually has vectors to search.
        EmvDocument document = documentService.findOwned(req.getDocumentId(), userEmail, isAdmin);
        if (document.getStatus() != DocumentStatus.INDEXED) {
            throw new IllegalStateException(
                    "Document '" + document.getTitle() + "' is not indexed yet (status: "
                            + document.getStatus() + "). Index it before asking questions.");
        }

        messageService.save(Message.builder()
                .conversationId(conv.getId())
                .role("USER")
                .content(req.getQuestion())
                .createdAt(Instant.now())
                .build());

        var conversationHistory = messageService.getMessages(conv.getId()).stream()
                .map(m -> new AiServiceClient.ConversationTurn(m.getRole(), m.getContent()))
                .toList();

        AiServiceClient.AiResponse aiResponse =
                aiServiceClient.ask(req.getQuestion(), document.getId(), conversationHistory);

        Message assistantMsg = messageService.save(Message.builder()
                .conversationId(conv.getId())
                .role("ASSISTANT")
                .content(aiResponse.answer())
                .citations(aiResponse.citations())
                .createdAt(Instant.now())
                .build());

        conv.setUpdatedAt(Instant.now());
        conversationRepository.save(conv);

        return AskResponse.builder()
                .messageId(assistantMsg.getId())
                .answer(aiResponse.answer())
                .citations(aiResponse.citations())
                .build();
    }
}
