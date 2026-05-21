package in.ouor.phosom.service;

import in.ouor.phosom.api.dto.FrameDtos.DownloadResponse;
import in.ouor.phosom.api.dto.FrameDtos.LikeResponse;
import in.ouor.phosom.domain.Frame;
import in.ouor.phosom.domain.FrameDownload;
import in.ouor.phosom.domain.FrameLike;
import in.ouor.phosom.repository.FrameDownloadRepository;
import in.ouor.phosom.repository.FrameLikeRepository;
import in.ouor.phosom.repository.FrameRepository;
import in.ouor.phosom.storage.R2Storage;
import jakarta.persistence.EntityManager;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.UUID;

/**
 * Likes and downloads. Counter columns on {@code frames} are kept in
 * sync by database triggers, so after an insert/delete we re-read the
 * row to return the authoritative count to the client instead of doing
 * +1/-1 math that could drift under concurrent writes.
 */
@Service
public class FrameInteractionService {

    /** Preset downloads are one-shot pulls; a minute is plenty. */
    private static final Duration PRESET_TTL = Duration.ofMinutes(5);

    private final FrameRepository frames;
    private final FrameLikeRepository likes;
    private final FrameDownloadRepository downloads;
    private final R2Storage storage;
    private final EntityManager em;

    public FrameInteractionService(FrameRepository frames,
                                   FrameLikeRepository likes,
                                   FrameDownloadRepository downloads,
                                   R2Storage storage,
                                   EntityManager em) {
        this.frames = frames;
        this.likes = likes;
        this.downloads = downloads;
        this.storage = storage;
        this.em = em;
    }

    /**
     * Toggle like for (user, frame). Returns the post-operation state.
     * Self-likes are permitted — checked at the domain layer and not
     * blocked here.
     */
    @Transactional
    public LikeResponse toggleLike(UUID userId, UUID frameId) {
        Frame frame = loadActive(frameId);
        boolean liked;
        if (likes.existsByUserIdAndFrameId(userId, frame.getId())) {
            likes.deleteByUserIdAndFrameId(userId, frame.getId());
            liked = false;
        } else {
            likes.save(FrameLike.builder().userId(userId).frameId(frame.getId()).build());
            liked = true;
        }
        // Trigger updates frames.like_count; refresh to see it.
        em.flush();
        em.refresh(frame);
        return new LikeResponse(liked, frame.getLikeCount());
    }

    /**
     * Record a download and hand back a short-lived presigned GET URL
     * for the preset file. Public endpoint — {@code userId} may be null
     * so anonymous downloads are still counted.
     */
    @Transactional
    public DownloadResponse recordDownload(UUID frameId, UUID userId) {
        Frame frame = loadActive(frameId);
        downloads.save(FrameDownload.builder().frameId(frame.getId()).userId(userId).build());
        em.flush();
        em.refresh(frame);
        String url = storage.presignGet(frame.getPresetObjectKey(), PRESET_TTL);
        return new DownloadResponse(url, PRESET_TTL.toSeconds(), frame.getDownloadCount());
    }

    private Frame loadActive(UUID frameId) {
        return frames.findActiveById(frameId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
