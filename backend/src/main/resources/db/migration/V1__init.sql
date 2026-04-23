-- =============================================
-- PHOSOM ERD v1
-- =============================================

-- 사용자
CREATE TABLE "Users" (
                         "id"          BIGSERIAL                NOT NULL,
                         "email"       VARCHAR(255)             NULL,
                         "nickname"    VARCHAR(50)              NULL,
                         "provider"    VARCHAR(20)              NULL,
                         "provider_id" VARCHAR(255)             NULL,
                         "image_url"   VARCHAR(600)             NULL,
                         "is_active"   BOOLEAN                  NOT NULL DEFAULT TRUE,
                         "created_at"  TIMESTAMP                NOT NULL DEFAULT CURRENT_TIMESTAMP,
                         "deleted_at"  TIMESTAMP                NULL,
                         "point"       BIGINT                   NOT NULL DEFAULT 0
);

-- 카테고리/태그
CREATE TABLE "Categories" (
                              "id"   BIGSERIAL    NOT NULL,
                              "name" VARCHAR(50)  NOT NULL
);

-- 프레임
CREATE TABLE "Frames" (
                          "id"          BIGSERIAL    NOT NULL,
                          "creator_id"  BIGINT       NOT NULL,
                          "title"       VARCHAR(100) NOT NULL,
                          "description" TEXT         NULL,
                          "image_url"   VARCHAR(600) NULL,
                          "recipe_json" JSONB        NULL,
                          "price"       INT          NOT NULL DEFAULT 0,
                          "is_public"   VARCHAR(20)  NOT NULL DEFAULT 'PRIVATE',
                          "created_at"  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
                          "share_id"    UUID         NULL,
                          "deleted_at"  TIMESTAMP    NULL
);

-- 스티커
CREATE TABLE "Stickers" (
                            "id"            BIGSERIAL    NOT NULL,
                            "creator_id"    BIGINT       NOT NULL,
                            "title"         VARCHAR(100) NOT NULL,
                            "description"   TEXT         NULL,
                            "image_url"     VARCHAR(500) NULL,
                            "created_at"    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
                            "registered_at" TIMESTAMP    NULL,
                            "is_public"     VARCHAR(20)  NOT NULL DEFAULT 'PRIVATE',
                            "file_uuid"     UUID         NULL,
                            "deleted_at"    TIMESTAMP    NULL
);

-- 구매한 프레임
CREATE TABLE "Owned_Frames" (
                                "user_id"    BIGINT    NOT NULL,
                                "frame_id"   BIGINT    NOT NULL,
                                "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 찜한 프레임
CREATE TABLE "Liked_Frames" (
                                "user_id"    BIGINT    NOT NULL,
                                "frame_id"   BIGINT    NOT NULL,
                                "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 찜한 스티커
CREATE TABLE "Liked_Stickers" (
                                  "user_id"    BIGINT    NOT NULL,
                                  "sticker_id" BIGINT    NOT NULL,
                                  "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 내 사진
CREATE TABLE "Photos" (
                          "id"         BIGSERIAL    NOT NULL,
                          "user_id"    BIGINT       NOT NULL,
                          "frame_id"   BIGINT       NOT NULL,
                          "image_url"  VARCHAR(600) NOT NULL,
                          "created_at" TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 포인트 로그
CREATE TABLE "Point_History" (
                                 "id"         BIGSERIAL   NOT NULL,
                                 "user_id"    BIGINT      NOT NULL,
                                 "amount"     INT         NOT NULL,
                                 "type"       VARCHAR(20) NOT NULL,
                                 "created_at" TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 프레임 태그 매핑
CREATE TABLE "Frame_Categories" (
                                    "frame_id"    BIGINT NOT NULL,
                                    "category_id" BIGINT NOT NULL
);

-- 스티커 태그 매핑
CREATE TABLE "Sticker_Categories" (
                                      "category_id" BIGINT NOT NULL,
                                      "sticker_id"  BIGINT NOT NULL
);

-- 배너
CREATE TABLE "Banners" (
                           "id"         BIGSERIAL    NOT NULL,
                           "image_url"  VARCHAR(600) NOT NULL,
                           "link_url"   VARCHAR(255) NULL,
                           "priority"   INT          NOT NULL DEFAULT 0,
                           "is_active"  BOOLEAN      NOT NULL DEFAULT TRUE,
                           "created_at" TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 알림
CREATE TABLE "Notifications" (
                                 "id"         BIGSERIAL   NOT NULL,
                                 "user_id"    BIGINT      NOT NULL,
                                 "type"       VARCHAR(20) NOT NULL,
                                 "message"    TEXT        NULL,
                                 "is_read"    BOOLEAN     NOT NULL DEFAULT FALSE,
                                 "created_at" TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- =============================================
-- PRIMARY KEYS
-- =============================================

ALTER TABLE "Users"              ADD CONSTRAINT "PK_USERS"              PRIMARY KEY ("id");
ALTER TABLE "Categories"         ADD CONSTRAINT "PK_CATEGORIES"         PRIMARY KEY ("id");
ALTER TABLE "Frames"             ADD CONSTRAINT "PK_FRAMES"             PRIMARY KEY ("id");
ALTER TABLE "Stickers"           ADD CONSTRAINT "PK_STICKERS"           PRIMARY KEY ("id");
ALTER TABLE "Owned_Frames"       ADD CONSTRAINT "PK_OWNED_FRAMES"       PRIMARY KEY ("user_id", "frame_id");
ALTER TABLE "Liked_Frames"       ADD CONSTRAINT "PK_LIKED_FRAMES"       PRIMARY KEY ("user_id", "frame_id");
ALTER TABLE "Liked_Stickers"     ADD CONSTRAINT "PK_LIKED_STICKERS"     PRIMARY KEY ("user_id", "sticker_id");
ALTER TABLE "Photos"             ADD CONSTRAINT "PK_PHOTOS"             PRIMARY KEY ("id");
ALTER TABLE "Point_History"      ADD CONSTRAINT "PK_POINT_HISTORY"      PRIMARY KEY ("id");
ALTER TABLE "Frame_Categories"   ADD CONSTRAINT "PK_FRAME_CATEGORIES"   PRIMARY KEY ("frame_id", "category_id");
ALTER TABLE "Sticker_Categories" ADD CONSTRAINT "PK_STICKER_CATEGORIES" PRIMARY KEY ("category_id", "sticker_id");
ALTER TABLE "Banners"            ADD CONSTRAINT "PK_BANNERS"            PRIMARY KEY ("id");
ALTER TABLE "Notifications"      ADD CONSTRAINT "PK_NOTIFICATIONS"      PRIMARY KEY ("id");

-- =============================================
-- FOREIGN KEYS
-- =============================================

-- Frames
ALTER TABLE "Frames" ADD CONSTRAINT "FK_Users_TO_Frames"
    FOREIGN KEY ("creator_id") REFERENCES "Users" ("id");

-- Stickers
ALTER TABLE "Stickers" ADD CONSTRAINT "FK_Users_TO_Stickers"
    FOREIGN KEY ("creator_id") REFERENCES "Users" ("id");

-- Owned_Frames
ALTER TABLE "Owned_Frames" ADD CONSTRAINT "FK_Users_TO_Owned_Frames"
    FOREIGN KEY ("user_id") REFERENCES "Users" ("id");
ALTER TABLE "Owned_Frames" ADD CONSTRAINT "FK_Frames_TO_Owned_Frames"
    FOREIGN KEY ("frame_id") REFERENCES "Frames" ("id");

-- Liked_Frames
ALTER TABLE "Liked_Frames" ADD CONSTRAINT "FK_Users_TO_Liked_Frames"
    FOREIGN KEY ("user_id") REFERENCES "Users" ("id");
ALTER TABLE "Liked_Frames" ADD CONSTRAINT "FK_Frames_TO_Liked_Frames"
    FOREIGN KEY ("frame_id") REFERENCES "Frames" ("id");

-- Liked_Stickers
ALTER TABLE "Liked_Stickers" ADD CONSTRAINT "FK_Users_TO_Liked_Stickers"
    FOREIGN KEY ("user_id") REFERENCES "Users" ("id");
ALTER TABLE "Liked_Stickers" ADD CONSTRAINT "FK_Stickers_TO_Liked_Stickers"
    FOREIGN KEY ("sticker_id") REFERENCES "Stickers" ("id");

-- Photos
ALTER TABLE "Photos" ADD CONSTRAINT "FK_Users_TO_Photos"
    FOREIGN KEY ("user_id") REFERENCES "Users" ("id");
ALTER TABLE "Photos" ADD CONSTRAINT "FK_Frames_TO_Photos"
    FOREIGN KEY ("frame_id") REFERENCES "Frames" ("id");

-- Point_History
ALTER TABLE "Point_History" ADD CONSTRAINT "FK_Users_TO_Point_History"
    FOREIGN KEY ("user_id") REFERENCES "Users" ("id");

-- Frame_Categories
ALTER TABLE "Frame_Categories" ADD CONSTRAINT "FK_Frames_TO_Frame_Categories"
    FOREIGN KEY ("frame_id") REFERENCES "Frames" ("id");
ALTER TABLE "Frame_Categories" ADD CONSTRAINT "FK_Categories_TO_Frame_Categories"
    FOREIGN KEY ("category_id") REFERENCES "Categories" ("id");

-- Sticker_Categories
ALTER TABLE "Sticker_Categories" ADD CONSTRAINT "FK_Categories_TO_Sticker_Categories"
    FOREIGN KEY ("category_id") REFERENCES "Categories" ("id");
ALTER TABLE "Sticker_Categories" ADD CONSTRAINT "FK_Stickers_TO_Sticker_Categories"
    FOREIGN KEY ("sticker_id") REFERENCES "Stickers" ("id");

-- Notifications
ALTER TABLE "Notifications" ADD CONSTRAINT "FK_Users_TO_Notifications"
    FOREIGN KEY ("user_id") REFERENCES "Users" ("id");

-- =============================================
-- INDEXES
-- =============================================

-- 공유링크 조회
CREATE UNIQUE INDEX "idx_frames_share_id"  ON "Frames"("share_id");

-- Soft Delete 필터링
CREATE INDEX "idx_frames_deleted_at"       ON "Frames"("deleted_at");
CREATE INDEX "idx_stickers_deleted_at"     ON "Stickers"("deleted_at");
CREATE INDEX "idx_users_deleted_at"        ON "Users"("deleted_at");

-- 자주 쓰는 조회
CREATE INDEX "idx_frames_creator_id"       ON "Frames"("creator_id");
CREATE INDEX "idx_stickers_creator_id"     ON "Stickers"("creator_id");