package com.phosom.domain.asset.repository;

import com.phosom.domain.asset.entity.Asset;
import com.phosom.global.type.PublicStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface AssetRepository extends JpaRepository<Asset, Long> {

    @EntityGraph(attributePaths = "creator")
    Optional<Asset> findByIdAndCreatorId(Long id, Long creatorId);

    @EntityGraph(attributePaths = "creator")
    Optional<Asset> findByFileUuid(java.util.UUID fileUuid);

    @EntityGraph(attributePaths = "creator")
    Slice<Asset> findAllByIsPublic(PublicStatus isPublic, Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    Page<Asset> findAllByCreatorId(Long creatorId, Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    @Query(value = """
        SELECT a FROM Asset a
        JOIN AssetCategory ac ON ac.asset = a
        WHERE ac.category.name = :tag
          AND a.isPublic = :status
        """)
    Slice<Asset> findByTag(@Param("tag") String tag,
                          @Param("status") PublicStatus status,
                          Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    @Query(value = """
        SELECT a FROM Asset a
        JOIN a.creator u
        WHERE (LOWER(a.title) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(u.nickname) LIKE LOWER(CONCAT('%', :keyword, '%')))
          AND a.isPublic = :status
        """)
    Slice<Asset> searchByKeyword(@Param("keyword") String keyword,
                                @Param("status") PublicStatus status,
                                Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    @Query(value = """
        SELECT a FROM Asset a
        JOIN a.creator u
        JOIN AssetCategory ac ON ac.asset = a
        WHERE (LOWER(a.title) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(u.nickname) LIKE LOWER(CONCAT('%', :keyword, '%')))
          AND ac.category.name = :tag
          AND a.isPublic = :status
        """)
    Slice<Asset> searchByKeywordAndTag(@Param("keyword") String keyword,
                                      @Param("tag") String tag,
                                      @Param("status") PublicStatus status,
                                      Pageable pageable);

    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Asset a SET a.likeCount = a.likeCount + 1 WHERE a.id = :id")
    void incrementLikeCount(@Param("id") Long id);

    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Asset a SET a.likeCount = a.likeCount - 1 WHERE a.id = :id AND a.likeCount > 0")
    void decrementLikeCount(@Param("id") Long id);
}
