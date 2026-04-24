package com.phosom.domain.banner.repository;

import com.phosom.domain.banner.entity.Banner;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BannerRepository extends JpaRepository<Banner, Long> {

    List<Banner> findAllByIsActiveTrueOrderByPriorityDescCreatedAtDesc();
}