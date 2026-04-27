package in.ouor.phosom.api;

import in.ouor.phosom.api.dto.FrameDtos.FrameListResponse;
import in.ouor.phosom.api.dto.FrameDtos.FrameResponse;
import in.ouor.phosom.service.FrameQueryService;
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

    public FrameController(FrameQueryService query) {
        this.query = query;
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

    @GetMapping("/{id}")
    public ResponseEntity<FrameResponse> detail(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return query.findActiveById(id, viewerId(jwt))
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    private static Sort sortFor(String key) {
        return switch (key) {
            case "popular" -> Sort.by(Sort.Direction.DESC, "likeCount", "createdAt");
            case "downloaded" -> Sort.by(Sort.Direction.DESC, "downloadCount", "createdAt");
            default -> Sort.by(Sort.Direction.DESC, "createdAt");
        };
    }

    private static UUID viewerId(Jwt jwt) {
        return jwt == null ? null : UUID.fromString(jwt.getSubject());
    }
}
