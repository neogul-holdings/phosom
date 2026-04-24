package com.phosom.domain.banner.service;

import com.phosom.domain.banner.dto.BannerResponse;
import com.phosom.domain.banner.repository.BannerRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class BannerService {

    private final BannerRepository bannerRepository;

    public List<BannerResponse> getActiveBanners() {
        return bannerRepository
                .findAllByIsActiveTrueOrderByPriorityDescCreatedAtDesc()
                .stream()
                .map(BannerResponse::from)
                .toList();
    }
}