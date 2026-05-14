// Canonical schema for the latest version. Always reflects the schema
// the app code expects — when SCHEMA_VERSION bumps, this file is
// updated alongside the migration that transforms older databases
// into this shape.
//
// `CREATE TABLE IF NOT EXISTS` makes this safe to run on every open:
// fresh installs get the canonical tables in one shot, existing
// installs already have them and skip. The migration runner handles
// the case where existing installs hold an older shape.

export const SCHEMA_SQL = `
  -- Captured composite photos. filename is the basename inside
  -- documentDirectory/captured-photos/ — joined with the dir at
  -- render time via capturedPhotoUri(). server_id + image_url track
  -- cloud-backup linkage: server_id is the main server's photo PK,
  -- image_url the CDN URL. Server-only rows (pulled in by gallery
  -- sync from another device) have filename = '' and render from
  -- image_url instead.
  CREATE TABLE IF NOT EXISTS captured_photos (
    id TEXT PRIMARY KEY NOT NULL,
    filename TEXT NOT NULL,
    preset_id TEXT,
    preset_name TEXT,
    created_at INTEGER NOT NULL,
    server_id TEXT,
    image_url TEXT,
    server_frame_id TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_captured_photos_created_at ON captured_photos(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_captured_photos_server_id ON captured_photos(server_id);

  -- Preset metadata cache. preset_id is the canonical identifier;
  -- the on-disk archive lives at presetPathOf(preset_id). The
  -- thumbnail extract is reproduced in cache by writeThumbnailToCache,
  -- so the DB does not record its path.
  CREATE TABLE IF NOT EXISTS preset_index (
    preset_id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    author TEXT,
    updated_at INTEGER NOT NULL,
    indexed_at INTEGER NOT NULL
  );

  -- Content-addressed asset store. Path is computed from hash + ext
  -- under documentDirectory/assets/ — no column for it.
  CREATE TABLE IF NOT EXISTS assets (
    hash TEXT PRIMARY KEY NOT NULL,
    ext TEXT NOT NULL,
    byte_length INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  -- Asset pinning. Each row records that an owner (a preset, a draft,
  -- or a single user sticker) holds a reference to a hash. Owners use
  -- the format 'preset:<id>' / 'draft:<id>' / 'sticker:<id>'. When the
  -- last row for a hash disappears, gcAssets is free to reclaim the
  -- file and its assets row.
  CREATE TABLE IF NOT EXISTS asset_refs (
    hash TEXT NOT NULL REFERENCES assets(hash) ON DELETE CASCADE,
    owner TEXT NOT NULL,
    PRIMARY KEY (hash, owner)
  );
  CREATE INDEX IF NOT EXISTS idx_asset_refs_owner ON asset_refs(owner);

  -- User-curated stickers. asset_hash + asset_ext together identify
  -- the AssetStore entry once the bytes have been ingested locally; the
  -- row also pins it via a per-sticker owner in asset_refs so deleting
  -- one sticker does not affect others that happen to share the same
  -- bytes. server_id + image_url are populated when the sticker has a
  -- server-side counterpart (either created via publishSticker or
  -- pulled in by syncRemoteStickers); NULL means local-only. After a
  -- remote-sync upsert the row may carry image_url with asset_hash
  -- still NULL until the bytes are downloaded on first render/use —
  -- the UI falls back to image_url in that interim.
  CREATE TABLE IF NOT EXISTS user_stickers (
    id TEXT PRIMARY KEY NOT NULL,
    asset_hash TEXT REFERENCES assets(hash) ON DELETE CASCADE,
    asset_ext TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    server_id TEXT,
    image_url TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_user_stickers_created_at ON user_stickers(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_user_stickers_hash ON user_stickers(asset_hash);
  CREATE INDEX IF NOT EXISTS idx_user_stickers_server_id ON user_stickers(server_id);

  -- Editor drafts. Each row mirrors a .frame.preset zip under
  -- documentDirectory/drafts/<id>.frame.preset; the row carries the
  -- summary fields the create-tab needs without unzipping every
  -- archive. Asset pinning (asset_refs) keeps the draft's referenced
  -- assets alive across gc passes.
  CREATE TABLE IF NOT EXISTS drafts (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    operation_count INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_drafts_updated_at ON drafts(updated_at DESC);
`;
