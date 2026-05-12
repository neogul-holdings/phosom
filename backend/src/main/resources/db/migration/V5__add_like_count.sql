-- V5: Add like_count column to frames and assets tables
ALTER TABLE frames ADD COLUMN like_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE assets ADD COLUMN like_count INTEGER NOT NULL DEFAULT 0;

-- Initial sync from liked_frames
UPDATE frames f
SET like_count = (
    SELECT COUNT(*)
    FROM liked_frames lf
    WHERE lf.frame_id = f.id
);

-- Initial sync from liked_assets
UPDATE assets a
SET like_count = (
    SELECT COUNT(*)
    FROM liked_assets la
    WHERE la.asset_id = a.id
);
