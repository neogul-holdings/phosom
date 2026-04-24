package com.phosom.domain.frame.repository;

import com.phosom.common.type.PublicStatus;
import com.phosom.domain.frame.entity.Frame;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface FrameRepository extends JpaRepository<Frame, Long> {

    @EntityGraph(attributePaths = "creator")
    Page<Frame> findAllByIsPublic(PublicStatus isPublic, Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    @Query(value = """
            SELECT f FROM Frame f
            JOIN FrameCategory fc ON fc.frame = f
            WHERE fc.category.name = :tag
              AND f.isPublic = :status
            """,
            countQuery = """
            SELECT COUNT(f) FROM Frame f
            JOIN FrameCategory fc ON fc.frame = f
            WHERE fc.category.name = :tag
              AND f.isPublic = :status
            """)
    Page<Frame> findByTag(@Param("tag") String tag,
                          @Param("status") PublicStatus status,
                          Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    Optional<Frame> findByShareId(UUID shareId);
}