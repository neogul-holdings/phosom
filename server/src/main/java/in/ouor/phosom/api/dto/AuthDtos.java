package in.ouor.phosom.api.dto;

import in.ouor.phosom.domain.User;
import jakarta.validation.constraints.NotBlank;

import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {}

    public record GoogleLoginRequest(@NotBlank String idToken) {}

    public record RefreshRequest(@NotBlank String refreshToken) {}

    public record LoginResponse(String accessToken, String refreshToken, UserResponse user) {}

    public record AccessResponse(String accessToken) {}

    public record UserResponse(UUID id, String email, String name, String avatarUrl) {
        public static UserResponse from(User u) {
            return new UserResponse(u.getId(), u.getEmail(), u.getName(), u.getAvatarUrl());
        }
    }
}
