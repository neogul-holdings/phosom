package in.ouor.phosom.repository;

import in.ouor.phosom.domain.Frame;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;
import java.util.UUID;

public interface FrameRepository extends JpaRepository<Frame, UUID> {

    /** Active (non-deleted) frames for the public feed / explore screens. */
    @Query("SELECT f FROM Frame f WHERE f.deletedAt IS NULL")
    Page<Frame> findAllActive(Pageable pageable);

    /** Frames owned by a given user, active only. */
    @Query("SELECT f FROM Frame f WHERE f.owner.id = :ownerId AND f.deletedAt IS NULL ORDER BY f.createdAt DESC")
    Page<Frame> findActiveByOwner(UUID ownerId, Pageable pageable);

    /** Single frame by id, only when not soft-deleted. */
    @Query("SELECT f FROM Frame f WHERE f.id = :id AND f.deletedAt IS NULL")
    Optional<Frame> findActiveById(UUID id);
}
