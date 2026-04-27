package in.ouor.phosom.api.dto;

import in.ouor.phosom.domain.Frame;
import in.ouor.phosom.domain.User;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class FrameDtos {

    private FrameDtos() {}

    public record UploadUrlsResponse(
            UUID pendingId,
            String presetPutUrl,
            String thumbnailPutUrl,
            long expiresInSeconds
    ) {}

    public record CreateFrameRequest(
            @NotNull UUID pendingId,
            @NotBlank @Size(max = 80) String name,
            @Size(max = 500) String description,
            @Min(1) int width,
            @Min(1) int height
    ) {}

    public record UpdateFrameRequest(
            @NotBlank @Size(max = 80) String name,
            @Size(max = 500) String description
    ) {}

    public record OwnerRef(UUID id, String name, String avatarUrl) {
        public static OwnerRef from(User u) {
            return new OwnerRef(u.getId(), u.getName(), u.getAvatarUrl());
        }
    }

    public record FrameResponse(
            UUID id,
            String name,
            String description,
            int width,
            int height,
            String thumbnailUrl,
            int likeCount,
            int downloadCount,
            OwnerRef owner,
            Instant createdAt,
            /** Null for unauthenticated requests. */
            Boolean likedByMe
    ) {
        public static FrameResponse of(Frame f, String thumbnailUrl, Boolean likedByMe) {
            return new FrameResponse(
                    f.getId(), f.getName(), f.getDescription(),
                    f.getWidth(), f.getHeight(), thumbnailUrl,
                    f.getLikeCount(), f.getDownloadCount(),
                    OwnerRef.from(f.getOwner()),
                    f.getCreatedAt(), likedByMe
            );
        }
    }

    public record FrameListResponse(List<FrameResponse> items, long totalElements, int page, int size) {}

    public record LikeResponse(boolean liked, int likeCount) {}

    public record DownloadResponse(String presetUrl, long expiresInSeconds, int downloadCount) {}
}
