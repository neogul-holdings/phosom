package in.ouor.phosom.repository;

import in.ouor.phosom.domain.FrameLike;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface FrameLikeRepository extends JpaRepository<FrameLike, FrameLike.Id> {

    boolean existsByUserIdAndFrameId(UUID userId, UUID frameId);

    void deleteByUserIdAndFrameId(UUID userId, UUID frameId);

    /** Return the subset of {@code frameIds} the given user has liked. */
    @Query("SELECT l.frameId FROM FrameLike l WHERE l.userId = :userId AND l.frameId IN :frameIds")
    List<UUID> findLikedFrameIds(UUID userId, Collection<UUID> frameIds);
}
