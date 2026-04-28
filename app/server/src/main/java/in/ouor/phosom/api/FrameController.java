package in.ouor.phosom.api;

import in.ouor.phosom.api.dto.FrameDtos.*;
import in.ouor.phosom.service.FrameInteractionService;
import in.ouor.phosom.service.FrameQueryService;
import in.ouor.phosom.service.FrameWriteService;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/frames")
public class FrameController {

    private static final int MAX_PAGE_SIZE = 50;

    private final FrameQueryService query;
    private final FrameWriteService write;
    private final FrameInteractionService interact;

    public FrameController(FrameQueryService query, FrameWriteService write, FrameInteractionService interact) {
        this.query = query;
        this.write = write;
        this.interact = interact;
    }

    /** Feed / explore — active frames, newest first. */
    @GetMapping
    public FrameListResponse list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "newest") String sort,
            @AuthenticationPrincipal Jwt jwt
    ) {
        int clamped = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        var pageable = PageRequest.of(Math.max(page, 0), clamped, sortFor(sort));
        var result = query.listActive(pageable, viewerId(jwt));
        return new FrameListResponse(result.getContent(), result.getTotalElements(), result.getNumber(), result.getSize());
    }

    /** A small curated pick for the home hero — currently just "most-liked, top 1". */
    @GetMapping("/featured")
    public ResponseEntity<FrameResponse> featured(@AuthenticationPrincipal Jwt jwt) {
        var pageable = PageRequest.of(0, 1, Sort.by(Sort.Direction.DESC, "likeCount"));
        var top = query.listActive(pageable, viewerId(jwt));
        if (top.isEmpty()) return ResponseEntity.noContent().build();
        return ResponseEntity.ok(top.getContent().get(0));
    }

    /** Frames owned by the authenticated caller, newest first. */
    @GetMapping("/mine")
    public FrameListResponse mine(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID me = viewerId(jwt);
        int clamped = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        // listByOwner already sorts by createdAt DESC via repository default.
        var pageable = PageRequest.of(Math.max(page, 0), clamped);
        var result = query.listByOwner(me, pageable, me);
        return new FrameListResponse(result.getContent(), result.getTotalElements(), result.getNumber(), result.getSize());
    }

    @GetMapping("/{id}")
    public ResponseEntity<FrameResponse> detail(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return query.findActiveById(id, viewerId(jwt))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    /** Request a pair of presigned PUT URLs for the preset + thumbnail. */
    @PostMapping("/upload-urls")
    public UploadUrlsResponse uploadUrls() {
        return write.issueUploadUrls();
    }

    /** Finalize an upload — client must have already PUT to both presigned URLs. */
    @PostMapping
    public FrameResponse create(@Valid @RequestBody CreateFrameRequest req, @AuthenticationPrincipal Jwt jwt) {
        UUID ownerId = viewerId(jwt);
        var frame = write.create(ownerId, req);
        return query.findActiveById(frame.getId(), ownerId)
                .orElseThrow(() -> new IllegalStateException("Frame just created but not found"));
    }

    /** Owner-only: edit name/description. Returns the fresh detail view. */
    @PatchMapping("/{id}")
    public FrameResponse update(@PathVariable UUID id,
                                @Valid @RequestBody UpdateFrameRequest req,
                                @AuthenticationPrincipal Jwt jwt) {
        UUID callerId = viewerId(jwt);
        write.update(callerId, id, req);
        return query.findActiveById(id, callerId)
                .orElseThrow(() -> new IllegalStateException("Frame just updated but not found"));
    }

    /** Owner-only: soft delete (hides from every listing, keeps R2 objects). */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        write.softDelete(viewerId(jwt), id);
        return ResponseEntity.noContent().build();
    }

    /** Toggle like for the authenticated user. Idempotent in effect: calling twice lands you back where you started. */
    @PostMapping("/{id}/like")
    public LikeResponse toggleLike(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return interact.toggleLike(viewerId(jwt), id);
    }

    /**
     * Record a download and hand back a presigned GET URL for the preset file.
     * Public: {@code jwt} is null for anonymous downloads, which are still counted.
     */
    @PostMapping("/{id}/download")
    public DownloadResponse download(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return interact.recordDownload(id, viewerId(jwt));
    }

    private static Sort sortFor(String key) {
        // The trailing id keeps the ordering deterministic when rows tie
        // on the primary sort columns — e.g. many freshly-uploaded frames
        // share likeCount=0, and createdAt has millisecond granularity.
        // Without a tiebreaker, the same row can drift between pages.
        return switch (key) {
            case "popular" -> Sort.by(Sort.Direction.DESC, "likeCount", "createdAt", "id");
            case "downloaded" -> Sort.by(Sort.Direction.DESC, "downloadCount", "createdAt", "id");
            default -> Sort.by(Sort.Direction.DESC, "createdAt", "id");
        };
    }

    private static UUID viewerId(Jwt jwt) {
        return jwt == null ? null : UUID.fromString(jwt.getSubject());
    }
}
