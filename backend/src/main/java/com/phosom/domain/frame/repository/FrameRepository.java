package com.phosom.domain.frame.repository;

import com.phosom.common.type.PublicStatus;
import com.phosom.domain.frame.Frame;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FrameRepository extends JpaRepository<Frame, Long> {

    @EntityGraph(attributePaths = "creator")
    Page<Frame> findAllByIsPublic(PublicStatus isPublic, Pageable pageable);
}