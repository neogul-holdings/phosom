package com.phosom.domain.frame.repository;

import com.phosom.domain.frame.entity.LikedFrame;
import com.phosom.domain.frame.entity.LikedFrameId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LikedFrameRepository extends JpaRepository<LikedFrame, LikedFrameId> {
}