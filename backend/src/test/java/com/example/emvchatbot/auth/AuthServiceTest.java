package com.example.emvchatbot.auth;

import com.example.emvchatbot.security.JwtUtil;
import com.example.emvchatbot.user.Role;
import com.example.emvchatbot.user.User;
import com.example.emvchatbot.user.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.time.Instant;
import java.util.Optional;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock UserRepository userRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock JwtUtil jwtUtil;
    @Mock AuthenticationManager authenticationManager;

    @InjectMocks AuthService authService;

    @Test
    void register_newUser_returnsTokenAndUserInfo() {
        RegisterRequest req = new RegisterRequest();
        req.setFirstName("Alice");
        req.setLastName("Doe");
        req.setEmail("alice@example.com");
        req.setPassword("password123");

        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("hashed");
        when(userRepository.save(any())).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId("u1");
            return u;
        });
        when(jwtUtil.generateToken("alice@example.com")).thenReturn("jwt-token");

        AuthResponse response = authService.register(req);

        assertThat(response.getToken()).isEqualTo("jwt-token");
        assertThat(response.getEmail()).isEqualTo("alice@example.com");
        assertThat(response.getRole()).isEqualTo(Role.USER);
    }

    @Test
    void register_duplicateEmail_throwsIllegalState() {
        RegisterRequest req = new RegisterRequest();
        req.setEmail("dup@example.com");
        req.setPassword("pass1234");
        when(userRepository.existsByEmail("dup@example.com")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(req))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Email already in use");
    }

    @Test
    void login_validCredentials_returnsToken() {
        LoginRequest req = new LoginRequest();
        req.setEmail("bob@example.com");
        req.setPassword("password123");

        User user = User.builder()
                .id("u2").email("bob@example.com").password("hashed")
                .firstName("Bob").lastName("Smith").role(Role.USER)
                .createdAt(Instant.now()).build();

        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(user));
        when(jwtUtil.generateToken("bob@example.com")).thenReturn("login-token");

        AuthResponse response = authService.login(req);

        assertThat(response.getToken()).isEqualTo("login-token");
        verify(authenticationManager).authenticate(any());
    }
}
