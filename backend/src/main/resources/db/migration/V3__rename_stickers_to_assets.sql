-- 1. 테이블명 변경
ALTER TABLE stickers RENAME TO assets;

-- 2. liked_stickers 테이블
ALTER TABLE liked_stickers RENAME TO liked_assets;
ALTER TABLE liked_assets RENAME COLUMN sticker_id TO asset_id;

ALTER TABLE liked_assets DROP CONSTRAINT fk_stickers_to_liked_stickers;
ALTER TABLE liked_assets DROP CONSTRAINT fk_users_to_liked_stickers;

ALTER TABLE liked_assets ADD CONSTRAINT fk_assets_to_liked_assets
    FOREIGN KEY (asset_id) REFERENCES assets (id);
ALTER TABLE liked_assets ADD CONSTRAINT fk_users_to_liked_assets
    FOREIGN KEY (user_id) REFERENCES users (id);

-- 3. sticker_categories 테이블
ALTER TABLE sticker_categories RENAME TO asset_categories;
ALTER TABLE asset_categories RENAME COLUMN sticker_id TO asset_id;

ALTER TABLE asset_categories DROP CONSTRAINT fk_stickers_to_sticker_categories;
ALTER TABLE asset_categories DROP CONSTRAINT fk_categories_to_sticker_categories;

ALTER TABLE asset_categories ADD CONSTRAINT fk_assets_to_asset_categories
    FOREIGN KEY (asset_id) REFERENCES assets (id);
ALTER TABLE asset_categories ADD CONSTRAINT fk_categories_to_asset_categories
    FOREIGN KEY (category_id) REFERENCES categories (id);

-- 4. PK 제약조건명 변경
ALTER TABLE assets RENAME CONSTRAINT pk_stickers TO pk_assets;
ALTER TABLE liked_assets RENAME CONSTRAINT pk_liked_stickers TO pk_liked_assets;
ALTER TABLE asset_categories RENAME CONSTRAINT pk_sticker_categories TO pk_asset_categories;

-- 5. 인덱스 변경
DROP INDEX idx_stickers_deleted_at;
CREATE INDEX idx_assets_deleted_at ON assets(deleted_at);

DROP INDEX idx_stickers_creator_id;
CREATE INDEX idx_assets_creator_id ON assets(creator_id);