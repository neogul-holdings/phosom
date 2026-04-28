package com.phosom.domain.category.repository;

import com.phosom.domain.category.entity.FrameCategory;
import com.phosom.domain.category.entity.FrameCategoryId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface FrameCategoryRepository extends JpaRepository<FrameCategory, FrameCategoryId> {
    @Modifying
    @Query("DELETE FROM FrameCategory fc WHERE fc.frame.id = :frameId")
    void bulkDeleteByFrameId(@Param("frameId") Long frameId);

    List<FrameCategory> findByFrameId(Long frameId);
}
