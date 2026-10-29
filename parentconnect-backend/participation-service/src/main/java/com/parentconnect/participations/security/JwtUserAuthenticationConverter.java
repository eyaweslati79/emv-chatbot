package com.parentconnect.participations.security;

import lombok.RequiredArgsConstructor;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * Transforme un JWT validé en authentification Spring :
 * <ul>
 *     <li>nom du principal = userId (UUID) extrait du claim configuré, ou de "sub" en repli ;</li>
 *     <li>autorités = ROLE_PARENT / ROLE_PROFESSIONNEL / ROLE_ADMIN.</li>
 * </ul>
 * Un token sans userId valide ou sans rôle reconnu est rejeté (401).
 */
@Component
@RequiredArgsConstructor
public class JwtUserAuthenticationConverter implements Converter<Jwt, AbstractAuthenticationToken> {

    private static final Set<String> KNOWN_ROLES = Set.of(Roles.PARENT, Roles.PROFESSIONNEL, Roles.ADMIN);

    private final JwtProperties properties;

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        UUID userId = extractUserId(jwt);
        Set<GrantedAuthority> authorities = extractAuthorities(jwt);
        if (authorities.isEmpty()) {
            throw new InvalidBearerTokenException("Le token ne contient aucun rôle reconnu");
        }
        return new JwtAuthenticationToken(jwt, authorities, userId.toString());
    }

    private UUID extractUserId(Jwt jwt) {
        Object raw = jwt.getClaims().get(properties.userIdClaim());
        if (raw == null) {
            raw = jwt.getSubject();
        }
        if (raw == null) {
            throw new InvalidBearerTokenException("Le token ne contient pas d'identifiant utilisateur");
        }
        try {
            return UUID.fromString(raw.toString());
        } catch (IllegalArgumentException ex) {
            throw new InvalidBearerTokenException("Identifiant utilisateur invalide dans le token");
        }
    }

    private Set<GrantedAuthority> extractAuthorities(Jwt jwt) {
        Set<String> rawRoles = new LinkedHashSet<>();
        collect(jwt.getClaims().get(properties.rolesClaim()), rawRoles);
        collect(jwt.getClaims().get("role"), rawRoles);

        Set<GrantedAuthority> authorities = new LinkedHashSet<>();
        for (String raw : rawRoles) {
            String role = raw.trim().toUpperCase(Locale.ROOT);
            if (role.startsWith("ROLE_")) {
                role = role.substring(5);
            }
            if (KNOWN_ROLES.contains(role)) {
                authorities.add(new SimpleGrantedAuthority("ROLE_" + role));
            }
        }
        return authorities;
    }

    private static void collect(Object claim, Set<String> target) {
        if (claim instanceof Collection<?> collection) {
            collection.stream().filter(java.util.Objects::nonNull).map(Object::toString).forEach(target::add);
        } else if (claim instanceof String value && !value.isBlank()) {
            for (String part : value.split("[,\\s]+")) {
                if (!part.isBlank()) {
                    target.add(part);
                }
            }
        }
    }
}
