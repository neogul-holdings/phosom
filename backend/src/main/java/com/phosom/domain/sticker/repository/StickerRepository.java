package com.phosom.domain.sticker.repository;

import com.phosom.domain.sticker.entity.Sticker;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface StickerRepository extends JpaRepository<Sticker, Long> {

    Optional<Sticker> findByIdAndCreatorId(Long id, Long creatorId);
}