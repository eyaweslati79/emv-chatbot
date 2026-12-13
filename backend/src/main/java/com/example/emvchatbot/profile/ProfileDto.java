package com.example.emvchatbot.profile;

import com.example.emvchatbot.user.Role;
import lombok.*;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProfileDto {

    private String id;
    private String email;
    private String firstName;
    private String lastName;
    private Role role;

    private Instant createdAt;

    /** How much data is attached to the account, so the user knows what deleting it would remove. */
    private long documentCount;
    private long conversationCount;

    /**
     * A freshly issued JWT, set only when the change just made invalidated
     * the caller's current token. The token's subject is the user's email,
     * so changing the email makes the old token unusable and the client
     * has to swap it in. Null on every other response.
     */
    private String token;
}
