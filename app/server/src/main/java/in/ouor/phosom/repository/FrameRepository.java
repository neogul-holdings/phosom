package in.ouor.phosom.repository;

import in.ouor.phosom.domain.Frame;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface FrameRepository extends JpaRepository<Frame, UUID> {

    /**
     * Active (non-deleted) frames for the public feed / explore screens.
     * The owner is fetched in the same query so FrameResponse.of can read
     * owner.name / avatarUrl without firing a per-row SELECT.
     */
    @Query("SELECT f FROM Frame f JOIN FETCH f.owner WHERE f.deletedAt IS NULL")
    Slice<Frame> findAllActive(Pageable pageable);

    /**
     * Frames owned by a given user, active only. Default ordering is
     * createdAt DESC with id as a tiebreaker so paginated callers see a
     * stable sequence even when the controller's Pageable omits Sort.
     */
    @Query("SELECT f FROM Frame f JOIN FETCH f.owner WHERE f.owner.id = :ownerId AND f.deletedAt IS NULL ORDER BY f.createdAt DESC, f.id DESC")
    Slice<Frame> findActiveByOwner(UUID ownerId, Pageable pageable);

    /** Single frame by id, only when not soft-deleted. */
    @Query("SELECT f FROM Frame f JOIN FETCH f.owner WHERE f.id = :id AND f.deletedAt IS NULL")
    Optional<Frame> findActiveById(UUID id);
}
