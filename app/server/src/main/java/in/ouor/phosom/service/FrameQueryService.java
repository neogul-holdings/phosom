package in.ouor.phosom.service;

import in.ouor.phosom.api.dto.FrameDtos.FrameResponse;
import in.ouor.phosom.domain.Frame;
import in.ouor.phosom.repository.FrameLikeRepository;
import in.ouor.phosom.repository.FrameRepository;
import in.ouor.phosom.storage.R2Storage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** Read-side operations shared by the public feed and owner's "my frames" view. */
@Service
public class FrameQueryService {

    /** Thumbnail presigned URLs live long enough to render a scrolling feed. */
    private static final Duration THUMBNAIL_TTL = Duration.ofHours(6);

    private final FrameRepository frames;
    private final FrameLikeRepository likes;
    private final R2Storage storage;

    public FrameQueryService(FrameRepository frames, FrameLikeRepository likes, R2Storage storage) {
        this.frames = frames;
        this.likes = likes;
        this.storage = storage;
    }

    @Transactional(readOnly = true)
    public Slice<FrameResponse> listActive(Pageable pageable, UUID viewerId) {
        return hydrate(frames.findAllActive(pageable), viewerId);
    }

    @Transactional(readOnly = true)
    public Slice<FrameResponse> listByOwner(UUID ownerId, Pageable pageable, UUID viewerId) {
        return hydrate(frames.findActiveByOwner(ownerId, pageable), viewerId);
    }

    @Transactional(readOnly = true)
    public Optional<FrameResponse> findActiveById(UUID id, UUID viewerId) {
        return frames.findActiveById(id)
                .map(f -> toResponse(f, viewerId, likedSet(viewerId, List.of(f))));
    }

    private Slice<FrameResponse> hydrate(Slice<Frame> slice, UUID viewerId) {
        Set<UUID> liked = likedSet(viewerId, slice.getContent());
        return slice.map(f -> toResponse(f, viewerId, liked));
    }

    private Set<UUID> likedSet(UUID viewerId, List<Frame> content) {
        if (viewerId == null || content.isEmpty()) return Set.of();
        var ids = content.stream().map(Frame::getId).toList();
        return Set.copyOf(likes.findLikedFrameIds(viewerId, ids));
    }

    private FrameResponse toResponse(Frame f, UUID viewerId, Set<UUID> liked) {
        String thumbnailUrl = storage.publicOrPresignedUrl(f.getThumbnailObjectKey(), THUMBNAIL_TTL);
        Boolean likedByMe = viewerId == null ? null : liked.contains(f.getId());
        return FrameResponse.of(f, thumbnailUrl, likedByMe);
    }
}
