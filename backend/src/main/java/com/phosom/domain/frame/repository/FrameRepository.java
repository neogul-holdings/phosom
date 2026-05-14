package com.phosom.domain.frame.repository;

import com.phosom.domain.frame.entity.Frame;
import com.phosom.global.type.PublicStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface FrameRepository extends JpaRepository<Frame, Long> {

    @EntityGraph(attributePaths = "creator")
    Slice<Frame> findAllByIsPublic(PublicStatus isPublic, Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    @Query(value = """
            SELECT f FROM Frame f
            JOIN FrameCategory fc ON fc.frame = f
            WHERE fc.category.name = :tag
              AND f.isPublic = :status
            """)
    Slice<Frame> findByTag(@Param("tag") String tag,
                          @Param("status") PublicStatus status,
                          Pageable pageable);

    @EntityGraph(attributePaths = {"creator", "frameCategories", "frameCategories.category"})
    Optional<Frame> findByShareId(UUID shareId);

    @EntityGraph(attributePaths = "creator")
    Page<Frame> findAllByCreatorId(Long creatorId, Pageable pageable);

    @EntityGraph(attributePaths = {"creator", "frameCategories", "frameCategories.category"})
    Optional<Frame> findWithCreatorById(Long id);

    @EntityGraph(attributePaths = "creator")
    @Query(value = """
        SELECT f FROM Frame f
        JOIN f.creator u
        WHERE (LOWER(f.title) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(u.nickname) LIKE LOWER(CONCAT('%', :keyword, '%')))
          AND f.isPublic = :status
        """)
    Slice<Frame> searchByKeyword(@Param("keyword") String keyword,
                                @Param("status") PublicStatus status,
                                Pageable pageable);

    @EntityGraph(attributePaths = "creator")
    @Query(value = """
        SELECT f FROM Frame f
        JOIN f.creator u
        JOIN FrameCategory fc ON fc.frame = f
        WHERE (LOWER(f.title) LIKE LOWER(CONCAT('%', :keyword, '%'))
               OR LOWER(u.nickname) LIKE LOWER(CONCAT('%', :keyword, '%')))
          AND fc.category.name = :tag
          AND f.isPublic = :status
        """)
    Slice<Frame> searchByKeywordAndTag(@Param("keyword") String keyword,
                                      @Param("tag") String tag,
                                      @Param("status") PublicStatus status,
                                      Pageable pageable);

    @EntityGraph(attributePaths = {"creator", "frameCategories", "frameCategories.category"})
    Optional<Frame> findWithCreatorByShareId(UUID shareId);

    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Frame f SET f.likeCount = f.likeCount + 1 WHERE f.id = :id")
    void incrementLikeCount(@Param("id") Long id);

    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE Frame f SET f.likeCount = f.likeCount - 1 WHERE f.id = :id AND f.likeCount > 0")
    void decrementLikeCount(@Param("id") Long id);
}
