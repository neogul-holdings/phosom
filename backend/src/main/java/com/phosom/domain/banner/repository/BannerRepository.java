package com.phosom.domain.banner.repository;

import java.util.List;

import com.phosom.domain.banner.entity.Banner;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface BannerRepository extends JpaRepository<Banner, Long> {

    @Query("SELECT b FROM Banner b WHERE b.isActive = true ORDER BY b.priority DESC, b.createdAt DESC")
    List<Banner> findActiveBanners();
}