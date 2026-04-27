package in.ouor.phosom.security;

import in.ouor.phosom.config.GoogleProperties;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;

/**
 * Verifies a Google-issued ID token against Google's published JWKs.
 * Signature + expiry are handled by Nimbus; issuer and audience
 * checks are applied manually because the accepted audience set is
 * deployment-specific.
 */
@Component
public class GoogleIdTokenVerifier {

    private static final String GOOGLE_JWK_URI = "https://www.googleapis.com/oauth2/v3/certs";
    private static final Set<String> VALID_ISSUERS = Set.of(
            "https://accounts.google.com",
            "accounts.google.com"
    );

    private final JwtDecoder decoder;
    private final GoogleProperties props;

    public GoogleIdTokenVerifier(GoogleProperties props) {
        this.props = props;
        this.decoder = NimbusJwtDecoder.withJwkSetUri(GOOGLE_JWK_URI).build();
    }

    public GoogleIdentity verify(String idToken) {
        Jwt jwt;
        try {
            jwt = decoder.decode(idToken);
        } catch (JwtException e) {
            throw new BadCredentialsException("Invalid Google ID token", e);
        }

        var issuer = jwt.getIssuer() == null ? null : jwt.getIssuer().toString();
        if (!VALID_ISSUERS.contains(issuer)) {
            throw new BadCredentialsException("Unexpected ID token issuer: " + issuer);
        }

        List<String> audiences = jwt.getAudience();
        List<String> accepted = props.allAudiences();
        if (audiences == null || audiences.stream().noneMatch(accepted::contains)) {
            throw new BadCredentialsException("ID token audience is not accepted");
        }

        return new GoogleIdentity(
                jwt.getSubject(),
                jwt.getClaimAsString("email"),
                jwt.getClaimAsString("name"),
                jwt.getClaimAsString("picture")
        );
    }
}
