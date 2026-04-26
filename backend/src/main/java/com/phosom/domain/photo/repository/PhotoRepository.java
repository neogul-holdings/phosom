package com.phosom.domain.photo.repository;

import com.phosom.domain.photo.entity.Photo;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PhotoRepository extends JpaRepository<Photo, Long> {

    @EntityGraph(attributePaths = "frame")
    Page<Photo> findAllByUserId(Long userId, Pageable pageable);
}