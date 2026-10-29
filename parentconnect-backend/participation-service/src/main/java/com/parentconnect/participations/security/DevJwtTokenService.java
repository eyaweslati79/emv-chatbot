package com.parentconnect.participations.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.context.annotation.Profile;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Génère des JWT de démonstration signés avec JWT_SECRET, au format attendu d'Identity & Family.
 * <b>Profil "dev" uniquement</b> : ce bean n'existe pas en production. La sécurité n'est jamais désactivée :
 * les tokens produits passent par la même validation que les vrais tokens.
 */
@Service
@Profile("dev")
public class DevJwtTokenService {

    private final NimbusJwtEncoder encoder;
    private final MacAlgorithm algorithm;
    private final JwtProperties properties;

    public DevJwtTokenService(SecretKey jwtSecretKey, MacAlgorithm jwtMacAlgorithm, JwtProperties properties) {
        this.encoder = new NimbusJwtEncoder(new ImmutableSecret<>(jwtSecretKey));
        this.algorithm = jwtMacAlgorithm;
        this.properties = properties;
    }

    public IssuedToken issue(UUID userId, List<String> roles, Duration validity) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(validity);
        JwtClaimsSet.Builder claims = JwtClaimsSet.builder()
                .subject(userId.toString())
                .issuedAt(now)
                .expiresAt(expiresAt)
                .claim(properties.userIdClaim(), userId.toString())
                .claim(properties.rolesClaim(), roles);
        if (properties.issuer() != null && !properties.issuer().isBlank()) {
            claims.issuer(properties.issuer());
        }
        String token = encoder.encode(JwtEncoderParameters.from(JwsHeader.with(algorithm).type("JWT").build(),
                claims.build())).getTokenValue();
        return new IssuedToken(token, "Bearer", expiresAt, userId, roles);
    }

    public record IssuedToken(String accessToken, String tokenType, Instant expiresAt, UUID userId, List<String> roles) {
    }
}
