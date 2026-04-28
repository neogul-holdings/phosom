package com.phosom.domain.asset.repository;

import com.phosom.domain.asset.entity.Asset;
import com.phosom.global.type.PublicStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface AssetRepository extends JpaRepository<Asset, Long> {

    Optional<Asset> findByIdAndCreatorId(Long id, Long creatorId);

    @EntityGraph(attributePaths = "creator")
    Page<Asset> findAllByIsPublic(PublicStatus isPublic, Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    Page<Asset> findAllByCreatorId(Long creatorId, Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    @Query(value = """
        SELECT a FROM Asset a
        JOIN AssetCategory ac ON ac.asset = a
        WHERE ac.category.name = :tag
          AND a.isPublic = :status
        """,
            countQuery = """
        SELECT COUNT(a) FROM Asset a
        JOIN AssetCategory ac ON ac.asset = a
        WHERE ac.category.name = :tag
          AND a.isPublic = :status
        """)
    Page<Asset> findByTag(@Param("tag") String tag,
                          @Param("status") PublicStatus status,
                          Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    @Query(value = """
        SELECT a FROM Asset a
        JOIN a.creator u
        WHERE (LOWER(a.title) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(u.nickname) LIKE LOWER(CONCAT('%', :keyword, '%')))
          AND a.isPublic = :status
        """,
            countQuery = """
        SELECT COUNT(a) FROM Asset a
        JOIN a.creator u
        WHERE (LOWER(a.title) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(u.nickname) LIKE LOWER(CONCAT('%', :keyword, '%')))
          AND a.isPublic = :status
        """)
    Page<Asset> searchByKeyword(@Param("keyword") String keyword,
                                @Param("status") PublicStatus status,
                                Pageable pageable);
}