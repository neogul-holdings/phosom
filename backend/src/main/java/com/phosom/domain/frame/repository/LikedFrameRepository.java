package com.phosom.domain.frame.repository;

import com.phosom.domain.frame.entity.LikedFrame;
import com.phosom.domain.frame.entity.LikedFrameId;
import com.phosom.global.type.PublicStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface LikedFrameRepository extends JpaRepository<LikedFrame, LikedFrameId> {

    @EntityGraph(attributePaths = {"frame", "frame.creator"})
    @Query("""
            SELECT lf FROM LikedFrame lf
            WHERE lf.id.userId = :userId
              AND lf.frame.isPublic = :status
            """)
    Page<LikedFrame> findByUserIdAndFrameIsPublic(
            @Param("userId") Long userId,
            @Param("status") PublicStatus status,
            Pageable pageable);

    @Query("SELECT lf.id.frameId FROM LikedFrame lf WHERE lf.id.userId = :userId AND lf.id.frameId IN :frameIds")
    List<Long> findLikedFrameIdsByUserIdAndFrameIds(@Param("userId") Long userId, @Param("frameIds") List<Long> frameIds);
}
