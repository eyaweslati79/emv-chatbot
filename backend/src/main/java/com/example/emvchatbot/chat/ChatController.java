package com.example.emvchatbot.chat;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;

    @PostMapping("/ask")
    public ResponseEntity<AskResponse> ask(
            @AuthenticationPrincipal UserDetails user,
            @Valid @RequestBody AskRequest req) {
        return ResponseEntity.ok(chatService.ask(user.getUsername(), req));
    }
}
