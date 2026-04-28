-- Baseline schema for phosom-server.
-- UUID generation uses pgcrypto's gen_random_uuid() which ships with
-- Postgres 13+. Timestamps are stored as timestamptz and the JVM is
-- pinned to UTC in application.yml.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ─── users ──────────────────────────────────────────────────
-- google_sub is nullable so we can seed system accounts (e.g. the
-- @phosom bot that owns the bundled content presets). Real users
-- always have a non-null google_sub filled from the verified ID
-- token's `sub` claim.
CREATE TABLE users (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    google_sub      text        UNIQUE,
    email           text        NOT NULL UNIQUE,
    name            text        NOT NULL,
    avatar_url      text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    last_login_at   timestamptz
);

-- ─── frames ─────────────────────────────────────────────────
-- deleted_at implements the "unpublish = soft delete" policy from
-- the product spec. Once set, the row is hidden from every listing
-- (public and owner) but the R2 objects and row stay around so
-- already-downloaded clients keep working offline and analytics
-- remain intact.
--
-- width/height are mirrored from the preset's createCanvas op so the
-- feed can compute aspect ratios without downloading the preset file.
--
-- like_count/download_count are denormalized for feed performance
-- and kept in sync by triggers defined further down.
CREATE TABLE frames (
    id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id              uuid        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    name                  text        NOT NULL,
    description           text,
    preset_object_key     text        NOT NULL,
    thumbnail_object_key  text        NOT NULL,
    width                 int         NOT NULL CHECK (width > 0),
    height                int         NOT NULL CHECK (height > 0),
    like_count            int         NOT NULL DEFAULT 0 CHECK (like_count >= 0),
    download_count        int         NOT NULL DEFAULT 0 CHECK (download_count >= 0),
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now(),
    deleted_at            timestamptz
);

-- Feed queries: "published (not deleted) frames, newest first".
-- Partial index keeps it small and hot even as deleted rows pile up.
CREATE INDEX idx_frames_feed
    ON frames (created_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_frames_owner
    ON frames (owner_id, created_at DESC)
    WHERE deleted_at IS NULL;

-- ─── frame_likes ────────────────────────────────────────────
-- Compound PK enforces one-like-per-user-per-frame. Self-likes are
-- explicitly allowed per spec — no CHECK guarding owner_id != user_id.
CREATE TABLE frame_likes (
    user_id     uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    frame_id    uuid        NOT NULL REFERENCES frames(id) ON DELETE CASCADE,
    created_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, frame_id)
);

CREATE INDEX idx_frame_likes_frame ON frame_likes (frame_id);

-- ─── frame_downloads ────────────────────────────────────────
-- Each row is one download event. No uniqueness — per spec the same
-- user re-downloading (after uninstall/logout/second device) counts
-- again. user_id is nullable because download is a public endpoint.
CREATE TABLE frame_downloads (
    id          bigserial   PRIMARY KEY,
    frame_id    uuid        NOT NULL REFERENCES frames(id) ON DELETE CASCADE,
    user_id     uuid        REFERENCES users(id) ON DELETE SET NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_frame_downloads_frame ON frame_downloads (frame_id, created_at DESC);

-- ─── Counter triggers ───────────────────────────────────────
-- Realtime denormalization. Cheaper than recomputing in feed queries
-- and simpler than a scheduled batch job. If contention on the
-- frames row becomes a problem we can revisit.

CREATE OR REPLACE FUNCTION frame_like_count_inc() RETURNS trigger AS $$
BEGIN
    UPDATE frames SET like_count = like_count + 1 WHERE id = NEW.frame_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION frame_like_count_dec() RETURNS trigger AS $$
BEGIN
    UPDATE frames SET like_count = like_count - 1 WHERE id = OLD.frame_id;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_frame_likes_insert
    AFTER INSERT ON frame_likes
    FOR EACH ROW EXECUTE FUNCTION frame_like_count_inc();

CREATE TRIGGER trg_frame_likes_delete
    AFTER DELETE ON frame_likes
    FOR EACH ROW EXECUTE FUNCTION frame_like_count_dec();

CREATE OR REPLACE FUNCTION frame_download_count_inc() RETURNS trigger AS $$
BEGIN
    UPDATE frames SET download_count = download_count + 1 WHERE id = NEW.frame_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_frame_downloads_insert
    AFTER INSERT ON frame_downloads
    FOR EACH ROW EXECUTE FUNCTION frame_download_count_inc();

-- ─── updated_at auto-touch ──────────────────────────────────
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_frames_updated_at
    BEFORE UPDATE ON frames
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
