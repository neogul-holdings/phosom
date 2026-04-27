package in.ouor.phosom.api;

import in.ouor.phosom.api.dto.AuthDtos.*;
import in.ouor.phosom.domain.User;
import in.ouor.phosom.repository.UserRepository;
import in.ouor.phosom.security.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api")
public class AuthController {

    private final AuthService auth;
    private final UserRepository users;

    public AuthController(AuthService auth, UserRepository users) {
        this.auth = auth;
        this.users = users;
    }

    /** Exchange a Google ID token for a server-issued access + refresh pair. */
    @PostMapping("/auth/google")
    public LoginResponse googleLogin(@Valid @RequestBody GoogleLoginRequest req) {
        var pair = auth.loginWithGoogle(req.idToken());
        return new LoginResponse(pair.access(), pair.refresh(), UserResponse.from(pair.user()));
    }

    /** Trade a valid refresh token for a new access token. */
    @PostMapping("/auth/refresh")
    public AccessResponse refresh(@Valid @RequestBody RefreshRequest req) {
        return new AccessResponse(auth.refresh(req.refreshToken()));
    }

    /** Return the currently authenticated user's profile. */
    @GetMapping("/me")
    public ResponseEntity<UserResponse> me(@AuthenticationPrincipal Jwt jwt) {
        UUID userId = UUID.fromString(jwt.getSubject());
        return users.findById(userId)
                .map(UserResponse::from)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
