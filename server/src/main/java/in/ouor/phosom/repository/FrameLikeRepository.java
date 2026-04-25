package in.ouor.phosom.repository;

import in.ouor.phosom.domain.FrameLike;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface FrameLikeRepository extends JpaRepository<FrameLike, FrameLike.Id> {

    boolean existsByUserIdAndFrameId(UUID userId, UUID frameId);

    void deleteByUserIdAndFrameId(UUID userId, UUID frameId);
}
