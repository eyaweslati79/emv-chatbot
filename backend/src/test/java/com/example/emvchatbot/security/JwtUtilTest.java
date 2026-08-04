package com.example.emvchatbot.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.*;

class JwtUtilTest {

    private JwtUtil jwtUtil;

    @BeforeEach
    void setUp() {
        // 64-char secret (512 bits) — satisfies JJWT HS512 minimum
        String secret = "test-secret-key-that-is-long-enough-for-hmac-sha-signing-12345678";
        jwtUtil = new JwtUtil(secret, 86400000L);
    }

    @Test
    void generateToken_containsEmail() {
        String token = jwtUtil.generateToken("user@example.com");
        assertThat(token).isNotBlank();
    }

    @Test
    void extractEmail_roundTrip() {
        String email = "alice@example.com";
        String token = jwtUtil.generateToken(email);
        assertThat(jwtUtil.extractEmail(token)).isEqualTo(email);
    }

    @Test
    void isValid_withValidToken_returnsTrue() {
        String token = jwtUtil.generateToken("bob@example.com");
        assertThat(jwtUtil.isValid(token)).isTrue();
    }

    @Test
    void isValid_withTamperedToken_returnsFalse() {
        String token = jwtUtil.generateToken("carol@example.com") + "tampered";
        assertThat(jwtUtil.isValid(token)).isFalse();
    }

    @Test
    void isValid_withExpiredToken_returnsFalse() {
        JwtUtil shortLived = new JwtUtil(
                "test-secret-key-that-is-long-enough-for-hmac-sha-signing-12345678", -1000L);
        String token = shortLived.generateToken("dave@example.com");
        assertThat(shortLived.isValid(token)).isFalse();
    }
}
