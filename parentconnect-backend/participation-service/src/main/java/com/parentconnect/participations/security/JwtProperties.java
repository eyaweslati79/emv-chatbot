package com.parentconnect.participations.security;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Paramètres de validation des JWT émis par le microservice Identity & Family.
 *
 * @param secret        secret HMAC partagé (variable d'environnement JWT_SECRET)
 * @param secretEncoding RAW (octets UTF-8 de la chaîne) ou BASE64
 * @param algorithm     HS256, HS384 ou HS512
 * @param issuer        émetteur attendu (claim "iss"), facultatif
 * @param userIdClaim   claim contenant l'identifiant utilisateur (UUID) ; "sub" est utilisé en repli
 * @param rolesClaim    claim contenant les rôles (liste ou chaîne) ; "role" est utilisé en repli
 * @param clockSkewSeconds tolérance d'horloge pour exp/nbf
 */
@Validated
@ConfigurationProperties(prefix = "security.jwt")
public record JwtProperties(
        @NotBlank(message = "JWT_SECRET doit être défini") String secret,
        SecretEncoding secretEncoding,
        String algorithm,
        String issuer,
        String userIdClaim,
        String rolesClaim,
        Long clockSkewSeconds
) {

    public enum SecretEncoding { RAW, BASE64 }

    public JwtProperties {
        secretEncoding = secretEncoding == null ? SecretEncoding.RAW : secretEncoding;
        algorithm = (algorithm == null || algorithm.isBlank()) ? "HS256" : algorithm.trim().toUpperCase();
        userIdClaim = (userIdClaim == null || userIdClaim.isBlank()) ? "userId" : userIdClaim;
        rolesClaim = (rolesClaim == null || rolesClaim.isBlank()) ? "roles" : rolesClaim;
        clockSkewSeconds = clockSkewSeconds == null ? 30L : clockSkewSeconds;
    }
}
