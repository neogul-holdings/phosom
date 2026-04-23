-- =============================================
-- PHOSOM ERD v1
-- =============================================

-- 사용자
CREATE TABLE users (
                       id          BIGSERIAL    NOT NULL,
                       email       VARCHAR(255) NULL,
                       nickname    VARCHAR(50)  NULL,
                       provider    VARCHAR(20)  NULL,
                       provider_id VARCHAR(255) NULL,
                       image_url   VARCHAR(600) NULL,
                       is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
                       created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
                       deleted_at  TIMESTAMP    NULL,
                       point       BIGINT       NOT NULL DEFAULT 0
);

-- 카테고리/태그
CREATE TABLE categories (
                            id   BIGSERIAL   NOT NULL,
                            name VARCHAR(50) NOT NULL
);

-- 프레임
CREATE TABLE frames (
                        id          BIGSERIAL    NOT NULL,
                        creator_id  BIGINT       NOT NULL,
                        title       VARCHAR(100) NOT NULL,
                        description TEXT         NULL,
                        image_url   VARCHAR(600) NULL,
                        recipe_json JSONB        NULL,
                        price       INT          NOT NULL DEFAULT 0,
                        is_public   VARCHAR(20)  NOT NULL DEFAULT 'PRIVATE'
                            CONSTRAINT chk_frames_is_public
                                CHECK (is_public IN ('PUBLIC', 'LINK_ONLY', 'PRIVATE')),
                        created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        share_id    UUID         NULL,
                        deleted_at  TIMESTAMP    NULL
);

-- 스티커
CREATE TABLE stickers (
                          id            BIGSERIAL    NOT NULL,
                          creator_id    BIGINT       NOT NULL,
                          title         VARCHAR(100) NOT NULL,
                          description   TEXT         NULL,
                          image_url     VARCHAR(500) NULL,
                          created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
                          registered_at TIMESTAMP    NULL,
                          is_public     VARCHAR(20)  NOT NULL DEFAULT 'PRIVATE'
                              CONSTRAINT chk_stickers_is_public
                                  CHECK (is_public IN ('PUBLIC', 'PRIVATE')),
                          file_uuid     UUID         NULL,
                          deleted_at    TIMESTAMP    NULL
);

-- 구매한 프레임
CREATE TABLE owned_frames (
                              user_id    BIGINT    NOT NULL,
                              frame_id   BIGINT    NOT NULL,
                              created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 찜한 프레임
CREATE TABLE liked_frames (
                              user_id    BIGINT    NOT NULL,
                              frame_id   BIGINT    NOT NULL,
                              created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 찜한 스티커
CREATE TABLE liked_stickers (
                                user_id    BIGINT    NOT NULL,
                                sticker_id BIGINT    NOT NULL,
                                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 내 사진
CREATE TABLE photos (
                        id         BIGSERIAL    NOT NULL,
                        user_id    BIGINT       NOT NULL,
                        frame_id   BIGINT       NOT NULL,
                        image_url  VARCHAR(600) NOT NULL,
                        created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 포인트 로그
CREATE TABLE point_history (
                               id         BIGSERIAL   NOT NULL,
                               user_id    BIGINT      NOT NULL,
                               amount     INT         NOT NULL,
                               type       VARCHAR(20) NOT NULL
                                   CONSTRAINT chk_point_history_type
                                       CHECK (type IN ('PURCHASE', 'CHARGE', 'REWARD')),
                               created_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 프레임 태그 매핑
CREATE TABLE frame_categories (
                                  frame_id    BIGINT NOT NULL,
                                  category_id BIGINT NOT NULL
);

-- 스티커 태그 매핑
CREATE TABLE sticker_categories (
                                    category_id BIGINT NOT NULL,
                                    sticker_id  BIGINT NOT NULL
);

-- 배너
CREATE TABLE banners (
                         id         BIGSERIAL    NOT NULL,
                         image_url  VARCHAR(600) NOT NULL,
                         link_url   VARCHAR(255) NULL,
                         priority   INT          NOT NULL DEFAULT 0,
                         is_active  BOOLEAN      NOT NULL DEFAULT TRUE,
                         created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 알림
CREATE TABLE notifications (
                               id         BIGSERIAL   NOT NULL,
                               user_id    BIGINT      NOT NULL,
                               type       VARCHAR(20) NOT NULL
                                   CONSTRAINT chk_notifications_type
                                       CHECK (type IN ('LIKE', 'SYSTEM', 'EVENT')),
                               message    TEXT        NULL,
                               is_read    BOOLEAN     NOT NULL DEFAULT FALSE,
                               created_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- PRIMARY KEYS
-- =============================================

ALTER TABLE users              ADD CONSTRAINT pk_users              PRIMARY KEY (id);
ALTER TABLE categories         ADD CONSTRAINT pk_categories         PRIMARY KEY (id);
ALTER TABLE frames             ADD CONSTRAINT pk_frames             PRIMARY KEY (id);
ALTER TABLE stickers           ADD CONSTRAINT pk_stickers           PRIMARY KEY (id);
ALTER TABLE owned_frames       ADD CONSTRAINT pk_owned_frames       PRIMARY KEY (user_id, frame_id);
ALTER TABLE liked_frames       ADD CONSTRAINT pk_liked_frames       PRIMARY KEY (user_id, frame_id);
ALTER TABLE liked_stickers     ADD CONSTRAINT pk_liked_stickers     PRIMARY KEY (user_id, sticker_id);
ALTER TABLE photos             ADD CONSTRAINT pk_photos             PRIMARY KEY (id);
ALTER TABLE point_history      ADD CONSTRAINT pk_point_history      PRIMARY KEY (id);
ALTER TABLE frame_categories   ADD CONSTRAINT pk_frame_categories   PRIMARY KEY (frame_id, category_id);
ALTER TABLE sticker_categories ADD CONSTRAINT pk_sticker_categories PRIMARY KEY (category_id, sticker_id);
ALTER TABLE banners            ADD CONSTRAINT pk_banners            PRIMARY KEY (id);
ALTER TABLE notifications      ADD CONSTRAINT pk_notifications      PRIMARY KEY (id);

-- =============================================
-- FOREIGN KEYS
-- =============================================

-- frames
ALTER TABLE frames ADD CONSTRAINT fk_users_to_frames
    FOREIGN KEY (creator_id) REFERENCES users (id);

-- stickers
ALTER TABLE stickers ADD CONSTRAINT fk_users_to_stickers
    FOREIGN KEY (creator_id) REFERENCES users (id);

-- owned_frames
ALTER TABLE owned_frames ADD CONSTRAINT fk_users_to_owned_frames
    FOREIGN KEY (user_id) REFERENCES users (id);
ALTER TABLE owned_frames ADD CONSTRAINT fk_frames_to_owned_frames
    FOREIGN KEY (frame_id) REFERENCES frames (id);

-- liked_frames
ALTER TABLE liked_frames ADD CONSTRAINT fk_users_to_liked_frames
    FOREIGN KEY (user_id) REFERENCES users (id);
ALTER TABLE liked_frames ADD CONSTRAINT fk_frames_to_liked_frames
    FOREIGN KEY (frame_id) REFERENCES frames (id);

-- liked_stickers
ALTER TABLE liked_stickers ADD CONSTRAINT fk_users_to_liked_stickers
    FOREIGN KEY (user_id) REFERENCES users (id);
ALTER TABLE liked_stickers ADD CONSTRAINT fk_stickers_to_liked_stickers
    FOREIGN KEY (sticker_id) REFERENCES stickers (id);

-- photos
ALTER TABLE photos ADD CONSTRAINT fk_users_to_photos
    FOREIGN KEY (user_id) REFERENCES users (id);
ALTER TABLE photos ADD CONSTRAINT fk_frames_to_photos
    FOREIGN KEY (frame_id) REFERENCES frames (id);

-- point_history
ALTER TABLE point_history ADD CONSTRAINT fk_users_to_point_history
    FOREIGN KEY (user_id) REFERENCES users (id);

-- frame_categories
ALTER TABLE frame_categories ADD CONSTRAINT fk_frames_to_frame_categories
    FOREIGN KEY (frame_id) REFERENCES frames (id);
ALTER TABLE frame_categories ADD CONSTRAINT fk_categories_to_frame_categories
    FOREIGN KEY (category_id) REFERENCES categories (id);

-- sticker_categories
ALTER TABLE sticker_categories ADD CONSTRAINT fk_categories_to_sticker_categories
    FOREIGN KEY (category_id) REFERENCES categories (id);
ALTER TABLE sticker_categories ADD CONSTRAINT fk_stickers_to_sticker_categories
    FOREIGN KEY (sticker_id) REFERENCES stickers (id);

-- notifications
ALTER TABLE notifications ADD CONSTRAINT fk_users_to_notifications
    FOREIGN KEY (user_id) REFERENCES users (id);

-- =============================================
-- INDEXES
-- =============================================

-- 공유링크 조회
CREATE UNIQUE INDEX idx_frames_share_id    ON frames(share_id);

-- Soft Delete 필터링
CREATE INDEX idx_frames_deleted_at         ON frames(deleted_at);
CREATE INDEX idx_stickers_deleted_at       ON stickers(deleted_at);
CREATE INDEX idx_users_deleted_at          ON users(deleted_at);

-- 자주 쓰는 조회
CREATE INDEX idx_frames_creator_id         ON frames(creator_id);
CREATE INDEX idx_stickers_creator_id       ON stickers(creator_id);