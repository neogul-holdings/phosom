package in.ouor.phosom.security;

import in.ouor.phosom.domain.User;
import in.ouor.phosom.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;

/**
 * Login orchestration. Verifies a Google ID token, upserts the local
 * user row, and issues a fresh access + refresh token pair.
 */
@Service
public class AuthService {

    private final GoogleIdTokenVerifier googleVerifier;
    private final UserRepository users;
    private final JwtService jwt;

    public AuthService(GoogleIdTokenVerifier googleVerifier, UserRepository users, JwtService jwt) {
        this.googleVerifier = googleVerifier;
        this.users = users;
        this.jwt = jwt;
    }

    public record TokenPair(String access, String refresh, User user) {}

    @Transactional
    public TokenPair loginWithGoogle(String idToken) {
        GoogleIdentity identity = googleVerifier.verify(idToken);
        User user = upsert(identity);
        return new TokenPair(jwt.issueAccess(user.getId()), jwt.issueRefresh(user.getId()), user);
    }

    public String refresh(String refreshToken) {
        var userId = jwt.validateRefresh(refreshToken);
        return jwt.issueAccess(userId);
    }

    private User upsert(GoogleIdentity identity) {
        Optional<User> existing = users.findByGoogleSub(identity.sub());
        if (existing.isEmpty()) {
            // Edge: a system seeded row may already exist with the same email
            // but no googleSub. Link them rather than failing the unique
            // constraint on email.
            existing = users.findByEmail(identity.email())
                    .filter(u -> u.getGoogleSub() == null);
        }
        User user = existing.orElseGet(() -> User.builder()
                .email(identity.email())
                .name(identity.name())
                .avatarUrl(identity.picture())
                .build());
        user.setGoogleSub(identity.sub());
        user.setEmail(identity.email());
        user.setName(identity.name());
        user.setAvatarUrl(identity.picture());
        user.setLastLoginAt(Instant.now());
        return users.save(user);
    }
}
