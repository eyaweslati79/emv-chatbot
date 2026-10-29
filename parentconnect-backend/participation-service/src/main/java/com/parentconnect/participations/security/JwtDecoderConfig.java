package com.parentconnect.participations.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Objects;

/**
 * Validation locale des JWT HMAC : signature, algorithme, expiration (obligatoire) et émetteur (facultatif).
 * Aucun JWT n'est émis en production par ce service.
 */
@Configuration
public class JwtDecoderConfig {

    @Bean
    public SecretKey jwtSecretKey(JwtProperties properties) {
        MacAlgorithm algorithm = macAlgorithm(properties);
        byte[] keyBytes = properties.secretEncoding() == JwtProperties.SecretEncoding.BASE64
                ? Base64.getDecoder().decode(properties.secret().trim())
                : properties.secret().getBytes(StandardCharsets.UTF_8);
        int minBytes = switch (algorithm) {
            case HS384 -> 48;
            case HS512 -> 64;
            default -> 32;
        };
        if (keyBytes.length < minBytes) {
            throw new IllegalStateException("JWT_SECRET trop court pour " + algorithm.getName()
                    + " : au moins " + minBytes + " octets sont requis");
        }
        return new SecretKeySpec(keyBytes, algorithm.getName().replace("HS", "HmacSHA"));
    }

    @Bean
    public MacAlgorithm jwtMacAlgorithm(JwtProperties properties) {
        return macAlgorithm(properties);
    }

    @Bean
    public JwtDecoder jwtDecoder(SecretKey jwtSecretKey, MacAlgorithm jwtMacAlgorithm, JwtProperties properties) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(jwtSecretKey)
                .macAlgorithm(jwtMacAlgorithm)
                .build();

        List<OAuth2TokenValidator<Jwt>> validators = new ArrayList<>();
        validators.add(new JwtTimestampValidator(Duration.ofSeconds(properties.clockSkewSeconds())));
        validators.add(new JwtClaimValidator<>(JwtClaimNames.EXP, Objects::nonNull));
        if (properties.issuer() != null && !properties.issuer().isBlank()) {
            validators.add(new JwtIssuerValidator(properties.issuer()));
        }
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(validators));
        return decoder;
    }

    private static MacAlgorithm macAlgorithm(JwtProperties properties) {
        MacAlgorithm algorithm = MacAlgorithm.from(properties.algorithm());
        if (algorithm == null) {
            throw new IllegalStateException("Algorithme JWT non supporté : " + properties.algorithm()
                    + " (valeurs acceptées : HS256, HS384, HS512)");
        }
        return algorithm;
    }
}
