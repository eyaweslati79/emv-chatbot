package com.parentconnect.participations.support;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Fabrique des JWT HS256 identiques à ceux d'Identity & Family, signés avec le secret de test.
 */
public final class TestJwtFactory {

    public static final String SECRET = "test-secret-for-integration-tests-0123456789-abcdef";

    private TestJwtFactory() {
    }

    public static String token(UUID userId, String... roles) {
        return token(SECRET, userId, Instant.now().plusSeconds(3600), roles);
    }

    public static String expiredToken(UUID userId, String... roles) {
        return token(SECRET, userId, Instant.now().minusSeconds(3600), roles);
    }

    public static String token(String secret, UUID userId, Instant expiresAt, String... roles) {
        var key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        var encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
        var claims = JwtClaimsSet.builder()
                .subject(userId.toString())
                .claim("userId", userId.toString())
                .claim("roles", List.of(roles))
                .issuedAt(expiresAt.minusSeconds(7200))
                .expiresAt(expiresAt)
                .build();
        return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
                .getTokenValue();
    }

    public static String bearer(UUID userId, String... roles) {
        return "Bearer " + token(userId, roles);
    }
}
