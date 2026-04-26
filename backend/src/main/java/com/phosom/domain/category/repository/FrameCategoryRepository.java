package com.phosom.domain.category.repository;

import com.phosom.domain.category.entity.FrameCategory;
import com.phosom.domain.category.entity.FrameCategoryId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FrameCategoryRepository extends JpaRepository<FrameCategory, FrameCategoryId> {
    void deleteAllByFrameId(Long frameId);
}