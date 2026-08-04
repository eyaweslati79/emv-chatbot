package com.example.emvchatbot.conversation;

import com.example.emvchatbot.message.MessageDto;
import com.example.emvchatbot.message.MessageService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/conversations")
@RequiredArgsConstructor
public class ConversationController {

    private final ConversationService conversationService;
    private final MessageService messageService;

    @GetMapping
    public ResponseEntity<List<ConversationDto>> list(@AuthenticationPrincipal UserDetails user) {
        return ResponseEntity.ok(conversationService.listConversations(user.getUsername()));
    }

    @PostMapping
    public ResponseEntity<ConversationDto> create(
            @AuthenticationPrincipal UserDetails user,
            @Valid @RequestBody CreateConversationRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(conversationService.createConversation(user.getUsername(), req));
    }

    @GetMapping("/{id}/messages")
    public ResponseEntity<List<MessageDto>> messages(
            @AuthenticationPrincipal UserDetails user,
            @PathVariable String id) {
        conversationService.getOwned(user.getUsername(), id); // ownership check
        return ResponseEntity.ok(messageService.getMessages(id));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<ConversationDto> rename(
            @AuthenticationPrincipal UserDetails user,
            @PathVariable String id,
            @Valid @RequestBody RenameConversationRequest req) {
        return ResponseEntity.ok(conversationService.renameConversation(user.getUsername(), id, req));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal UserDetails user,
            @PathVariable String id) {
        conversationService.deleteConversation(user.getUsername(), id);
        return ResponseEntity.noContent().build();
    }
}
