package com.phosom.domain.category.repository;

import com.phosom.domain.category.entity.StickerCategory;
import com.phosom.domain.category.entity.StickerCategoryId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StickerCategoryRepository extends JpaRepository<StickerCategory, StickerCategoryId> {
}
