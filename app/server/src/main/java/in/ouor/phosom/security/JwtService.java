package in.ouor.phosom.security;

import in.ouor.phosom.config.JwtProperties;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

import javax.crypto.spec.SecretKeySpec;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.UUID;

/**
 * Issues and validates the two kinds of self-signed JWTs the app uses:
 * <ul>
 *   <li>{@code access} — short-lived, attached to every API call.</li>
 *   <li>{@code refresh} — long-lived, only accepted by /api/auth/refresh.</li>
 * </ul>
 * Both are signed with the same HS256 key. The {@code type} claim
 * distinguishes them so a stolen access token can't be replayed
 * against the refresh endpoint and vice versa.
 */
@Service
public class JwtService {

    public static final String TYPE_CLAIM = "typ";
    public static final String TYPE_ACCESS = "access";
    public static final String TYPE_REFRESH = "refresh";
    public static final String ISSUER = "phosom-server";

    private final JwtEncoder encoder;
    private final JwtDecoder refreshDecoder;
    private final JwtProperties props;

    public JwtService(JwtEncoder encoder, JwtProperties props) {
        this.encoder = encoder;
        this.props = props;
        // Separate decoder for refresh tokens — the request-auth
        // decoder (bean in SecurityConfig) rejects anything that is
        // not typ=access, so we can't reuse it here.
        var key = new SecretKeySpec(Base64.getDecoder().decode(props.secret()), "HmacSHA256");
        this.refreshDecoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
    }

    public String issueAccess(UUID userId) {
        return issue(userId, TYPE_ACCESS, props.accessTtlMinutes(), ChronoUnit.MINUTES);
    }

    public String issueRefresh(UUID userId) {
        return issue(userId, TYPE_REFRESH, props.refreshTtlDays(), ChronoUnit.DAYS);
    }

    /** Decode a refresh token and return the owning user id. Throws if invalid or wrong type. */
    public UUID validateRefresh(String token) {
        Jwt jwt;
        try {
            jwt = refreshDecoder.decode(token);
        } catch (JwtException e) {
            throw new BadCredentialsException("Invalid refresh token", e);
        }
        if (!TYPE_REFRESH.equals(jwt.getClaimAsString(TYPE_CLAIM))) {
            throw new BadCredentialsException("Not a refresh token");
        }
        return UUID.fromString(jwt.getSubject());
    }

    private String issue(UUID userId, String type, long ttl, ChronoUnit unit) {
        Instant now = Instant.now();
        var claims = JwtClaimsSet.builder()
                .issuer(ISSUER)
                .subject(userId.toString())
                .issuedAt(now)
                .expiresAt(now.plus(ttl, unit))
                .claim(TYPE_CLAIM, type)
                .build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
