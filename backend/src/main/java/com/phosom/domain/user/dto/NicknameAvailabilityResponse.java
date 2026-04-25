package com.phosom.domain.user.dto;

public record NicknameAvailabilityResponse(
        boolean available,
        String reason
) {
    public static NicknameAvailabilityResponse ok() {
        return new NicknameAvailabilityResponse(true, null);
    }

    public static NicknameAvailabilityResponse unavailable(String reason) {
        return new NicknameAvailabilityResponse(false, reason);
    }
}
