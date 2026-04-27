package in.ouor.phosom.service;

import in.ouor.phosom.api.dto.FrameDtos.CreateFrameRequest;
import in.ouor.phosom.api.dto.FrameDtos.UpdateFrameRequest;
import in.ouor.phosom.api.dto.FrameDtos.UploadUrlsResponse;
import in.ouor.phosom.domain.Frame;
import in.ouor.phosom.domain.User;
import in.ouor.phosom.repository.FrameRepository;
import in.ouor.phosom.repository.UserRepository;
import in.ouor.phosom.storage.R2Storage;
import jakarta.persistence.EntityManager;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Service
public class FrameWriteService {

    private static final Duration UPLOAD_TTL = Duration.ofMinutes(15);

    private final FrameRepository frames;
    private final UserRepository users;
    private final R2Storage storage;
    private final EntityManager em;

    public FrameWriteService(FrameRepository frames, UserRepository users, R2Storage storage, EntityManager em) {
        this.frames = frames;
        this.users = users;
        this.storage = storage;
        this.em = em;
    }

    /**
     * Issue a pair of presigned PUT URLs so the client can upload
     * preset bytes + thumbnail directly to R2. The returned
     * {@code pendingId} must be passed to {@link #create} afterwards —
     * we reuse it as the frame's primary key so no object copy is
     * needed on finalization.
     */
    public UploadUrlsResponse issueUploadUrls() {
        UUID pendingId = UUID.randomUUID();
        String presetUrl = storage.presignPut(
                FrameStorageKeys.presetKey(pendingId),
                "application/octet-stream",
                UPLOAD_TTL);
        String thumbUrl = storage.presignPut(
                FrameStorageKeys.thumbnailKey(pendingId),
                "image/png",
                UPLOAD_TTL);
        return new UploadUrlsResponse(pendingId, presetUrl, thumbUrl, UPLOAD_TTL.toSeconds());
    }

    @Transactional
    public Frame create(UUID ownerId, CreateFrameRequest req) {
        User owner = users.findById(ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown owner"));

        String presetKey = FrameStorageKeys.presetKey(req.pendingId());
        String thumbnailKey = FrameStorageKeys.thumbnailKey(req.pendingId());
        if (!storage.exists(presetKey) || !storage.exists(thumbnailKey)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Upload incomplete: preset or thumbnail missing in storage");
        }

        Frame frame = Frame.builder()
                .id(req.pendingId())
                .owner(owner)
                .name(req.name())
                .description(req.description())
                .presetObjectKey(presetKey)
                .thumbnailObjectKey(thumbnailKey)
                .width(req.width())
                .height(req.height())
                .build();
        // persist() rather than save(): the id is pre-assigned (it's
        // the pendingId the client used to upload to R2), which makes
        // SimpleJpaRepository.save() route to merge — that fires an
        // UPDATE against a non-existent row and fails with
        // StaleObjectStateException.
        em.persist(frame);
        return frame;
    }

    @Transactional
    public Frame update(UUID callerId, UUID frameId, UpdateFrameRequest req) {
        Frame frame = loadOwned(callerId, frameId);
        frame.setName(req.name());
        frame.setDescription(req.description());
        return frame;
    }

    /** Soft delete — sets deletedAt. R2 objects stay so offline clients keep working. */
    @Transactional
    public void softDelete(UUID callerId, UUID frameId) {
        Frame frame = loadOwned(callerId, frameId);
        frame.setDeletedAt(Instant.now());
    }

    private Frame loadOwned(UUID callerId, UUID frameId) {
        Frame frame = frames.findActiveById(frameId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!frame.getOwner().getId().equals(callerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not the owner of this frame");
        }
        return frame;
    }
}
