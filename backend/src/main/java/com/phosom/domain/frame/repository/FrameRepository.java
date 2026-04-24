package com.phosom.domain.frame.repository;

import com.phosom.common.type.PublicStatus;
import com.phosom.domain.frame.Frame;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FrameRepository extends JpaRepository<Frame, Long> {

    @Query("SELECT f FROM Frame f JOIN FETCH f.creator WHERE f.isPublic = :status ORDER BY f.createdAt DESC")
    List<Frame> findPublicFrames(@Param("status") PublicStatus status);
}