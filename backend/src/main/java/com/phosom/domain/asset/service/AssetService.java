package com.phosom.domain.asset.service;

import com.phosom.domain.asset.dto.AssetDetailResponse;
import com.phosom.domain.asset.dto.AssetRemoveBgResponse;
import com.phosom.domain.asset.dto.AssetUpdateRequest;
import com.phosom.domain.asset.entity.LikedAsset;
import com.phosom.domain.asset.entity.LikedAssetId;
import com.phosom.domain.asset.repository.LikedAssetRepository;
import com.phosom.domain.category.entity.Category;
import com.phosom.domain.category.entity.AssetCategory;
import com.phosom.domain.category.entity.AssetCategoryId;
import com.phosom.domain.category.repository.CategoryRepository;
import com.phosom.domain.category.repository.AssetCategoryRepository;
import com.phosom.domain.asset.dto.AssetCreateRequest;
import com.phosom.domain.asset.dto.AssetResponse;
import com.phosom.domain.asset.entity.Asset;
import com.phosom.domain.asset.repository.AssetRepository;
import com.phosom.domain.user.entity.User;
import com.phosom.domain.user.repository.UserRepository;
import com.phosom.global.common.exception.BusinessException;
import com.phosom.global.common.exception.ErrorCode;
import com.phosom.global.infra.runpod.RunpodClient;
import com.phosom.global.type.PublicStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AssetService {

    private final AssetRepository assetRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final AssetCategoryRepository assetCategoryRepository;
    private final LikedAssetRepository likedAssetRepository;
    private final RunpodClient runpodClient;

    @Transactional
    public AssetResponse createAsset(Long userId, AssetCreateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

        PublicStatus status = request.isPublic() != null ? request.isPublic() : PublicStatus.PRIVATE;

        if (status == PublicStatus.PUBLIC && (request.title() == null || request.title().isBlank())) {
            throw new BusinessException(ErrorCode.ASSET_TITLE_REQUIRED);
        }

        Asset asset = Asset.builder()
                .creator(user)
                .title(request.title())
                .description(request.description())
                .imageUrl(request.imageUrl())
                .isPublic(status)
                .build();

        assetRepository.save(asset);

        if (request.categoryIds() != null && !request.categoryIds().isEmpty()) {
            request.categoryIds().forEach(categoryId -> {
                Category category = categoryRepository.findById(categoryId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));

                assetCategoryRepository.save(AssetCategory.builder()
                        .id(new AssetCategoryId(categoryId, asset.getId()))
                        .category(category)
                        .asset(asset)
                        .build());
            });
        }

        return AssetResponse.from(asset, false);
    }

    @Transactional
    public void deleteAsset(Long userId, Long assetId) {
        Asset asset = assetRepository.findByIdAndCreatorId(assetId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ASSET_NOT_FOUND,
                        "에셋을 찾을 수 없거나 권한이 없습니다."));

        asset.softDelete();
    }

    @Transactional
    public AssetResponse updateAsset(Long userId, Long assetId, AssetUpdateRequest request) {
        Asset asset = assetRepository.findByIdAndCreatorId(assetId, userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.ASSET_NOT_FOUND,
                        "에셋을 찾을 수 없거나 권한이 없습니다."));

        PublicStatus status = request.isPublic() != null ? request.isPublic() : asset.getIsPublic();

        if (status == PublicStatus.PUBLIC && (request.title() == null || request.title().isBlank())) {
            throw new BusinessException(ErrorCode.ASSET_TITLE_REQUIRED);
        }

        asset.update(request.title(), request.description(), status);

        if (request.categoryIds() != null) {
            assetCategoryRepository.deleteByAssetId(assetId);
            request.categoryIds().forEach(categoryId -> {
                Category category = categoryRepository.findById(categoryId)
                        .orElseThrow(() -> new BusinessException(ErrorCode.CATEGORY_NOT_FOUND));
                assetCategoryRepository.save(AssetCategory.builder()
                        .id(new AssetCategoryId(categoryId, assetId))
                        .category(category)
                        .asset(asset)
                        .build());
            });
        }

        return AssetResponse.from(asset, false);
    }

    public Slice<AssetResponse> getPublicAssets(Long userId, Pageable pageable) {
        Slice<Asset> assets = assetRepository.findAllByIsPublic(PublicStatus.PUBLIC, pageable);

        if (userId == null) {
            return assets.map(asset -> AssetResponse.from(asset, false));
        }

        List<Long> assetIds = assets.stream().map(Asset::getId).toList();
        List<Long> likedIds = likedAssetRepository.findLikedAssetIdsByUserIdAndAssetIds(userId, assetIds);

        return assets.map(asset -> AssetResponse.from(asset, likedIds.contains(asset.getId())));
    }

    public Slice<AssetResponse> getAssetsByTag(String tag, Long userId, Pageable pageable) {
        Slice<Asset> assets = assetRepository.findByTag(tag, PublicStatus.PUBLIC, pageable);

        if (userId == null) {
            return assets.map(asset -> AssetResponse.from(asset, false));
        }

        List<Long> assetIds = assets.stream().map(Asset::getId).toList();
        List<Long> likedIds = likedAssetRepository.findLikedAssetIdsByUserIdAndAssetIds(userId, assetIds);

        return assets.map(asset -> AssetResponse.from(asset, likedIds.contains(asset.getId())));
    }

    public Slice<AssetResponse> searchAssets(String keyword, String tag, Long userId, Pageable pageable) {
        Slice<Asset> assets;
        if (tag != null && !tag.equals("전체")) {
            assets = assetRepository.searchByKeywordAndTag(keyword, tag, PublicStatus.PUBLIC, pageable);
        } else {
            assets = assetRepository.searchByKeyword(keyword, PublicStatus.PUBLIC, pageable);
        }

        if (userId == null) {
            return assets.map(asset -> AssetResponse.from(asset, false));
        }

        List<Long> assetIds = assets.stream().map(Asset::getId).toList();
        List<Long> likedIds = likedAssetRepository.findLikedAssetIdsByUserIdAndAssetIds(userId, assetIds);

        return assets.map(asset -> AssetResponse.from(asset, likedIds.contains(asset.getId())));
    }

    @Transactional
    public void like(Long userId, Long assetId) {
        if (!assetRepository.existsById(assetId)) {
            throw new BusinessException(ErrorCode.ASSET_NOT_FOUND);
        }
        try {
            LikedAsset liked = LikedAsset.builder()
                    .id(new LikedAssetId(userId, assetId))
                    .user(userRepository.getReferenceById(userId))
                    .asset(assetRepository.getReferenceById(assetId))
                    .build();
            likedAssetRepository.save(liked);
            assetRepository.incrementLikeCount(assetId);
        } catch (DataIntegrityViolationException e) {
            throw new BusinessException(ErrorCode.ALREADY_LIKED);
        }
    }

    @Transactional
    public void unlike(Long userId, Long assetId) {
        LikedAssetId id = new LikedAssetId(userId, assetId);
        if (!likedAssetRepository.existsById(id)) {
            throw new BusinessException(ErrorCode.LIKE_NOT_FOUND);
        }
        likedAssetRepository.deleteById(id);
        assetRepository.decrementLikeCount(assetId);
    }

    public Page<AssetResponse> getMyAssets(Long userId, Pageable pageable) {
        return assetRepository
                .findAllByCreatorId(userId, pageable)
                .map(asset -> AssetResponse.from(asset, false));
    }

    public AssetDetailResponse getAssetDetail(Long userId, String idOrUuid) {
        Asset asset;
        try {
            if (idOrUuid.contains("-")) {
                asset = assetRepository.findByFileUuid(UUID.fromString(idOrUuid))
                        .orElseThrow(() -> new BusinessException(ErrorCode.ASSET_NOT_FOUND));
            } else {
                asset = assetRepository.findById(Long.parseLong(idOrUuid))
                        .orElseThrow(() -> new BusinessException(ErrorCode.ASSET_NOT_FOUND));
            }
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.ASSET_NOT_FOUND);
        }

        if (asset.getIsPublic() == PublicStatus.PRIVATE) {
            if (userId == null || !asset.getCreator().getId().equals(userId)) {
                throw new BusinessException(ErrorCode.ASSET_NOT_FOUND,
                        "에셋을 찾을 수 없거나 권한이 없습니다.");
            }
        }

        boolean isLiked = false;
        if (userId != null) {
            isLiked = likedAssetRepository.existsById(new LikedAssetId(userId, asset.getId()));
        }

        return AssetDetailResponse.from(asset, assetCategoryRepository.findByAssetId(asset.getId()), isLiked);
    }

    public Page<AssetResponse> getLikedAssets(Long userId, Pageable pageable) {
        return likedAssetRepository
                .findByUserIdAndAssetIsPublic(userId, PublicStatus.PUBLIC, pageable)
                .map(la -> AssetResponse.from(la.getAsset(), true));
    }

    @Transactional
    public AssetRemoveBgResponse removeBg(Long userId, MultipartFile image) {
        if (image.getSize() > 20 * 1024 * 1024) {
            throw new BusinessException(ErrorCode.AI_IMAGE_TOO_LARGE);
        }

        String dataUri = toDataUri(image);
        String resultDataUri = runpodClient.removeBg(dataUri);

        return new AssetRemoveBgResponse(resultDataUri);
    }

    private String toDataUri(MultipartFile image) {
        try {
            String base64 = Base64.getEncoder().encodeToString(image.getBytes());
            return "data:" + image.getContentType() + ";base64," + base64;
        } catch (IOException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT_VALUE);
        }
    }
}
