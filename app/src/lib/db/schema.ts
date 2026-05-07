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
  CREATE TABLE IF NOT EXISTS bookmarks (
    key TEXT PRIMARY KEY NOT NULL,
    kind TEXT NOT NULL,
    preset_id TEXT,
    preset_path TEXT,
    added_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_bookmarks_added_at ON bookmarks(added_at DESC);

  CREATE TABLE IF NOT EXISTS captured_photos (
    id TEXT PRIMARY KEY NOT NULL,
    uri TEXT NOT NULL,
    preset_id TEXT,
    preset_name TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_captured_photos_created_at ON captured_photos(created_at DESC);

  CREATE TABLE IF NOT EXISTS preset_index (
    preset_path TEXT PRIMARY KEY NOT NULL,
    preset_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    author TEXT,
    thumbnail_uri TEXT,
    updated_at INTEGER NOT NULL,
    indexed_at INTEGER NOT NULL
  );

  -- Content-addressed asset store. The hash uniquely identifies a
  -- byte sequence; path points at documentDirectory/assets/<hash>.<ext>.
  CREATE TABLE IF NOT EXISTS assets (
    hash TEXT PRIMARY KEY NOT NULL,
    ext TEXT NOT NULL,
    path TEXT NOT NULL,
    byte_length INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );

  -- Many-to-many between asset hashes and the presets that reference them.
  -- A row's existence is the refcount: if no rows survive for a hash, the
  -- file under assets/<hash>.<ext> can be reclaimed.
  CREATE TABLE IF NOT EXISTS asset_refs (
    hash TEXT NOT NULL,
    preset_path TEXT NOT NULL,
    PRIMARY KEY (hash, preset_path)
  );
  CREATE INDEX IF NOT EXISTS idx_asset_refs_preset ON asset_refs(preset_path);

  -- User-curated stickers. asset_ref points at the AssetStore copy of
  -- the cropped (and optionally background-removed) image so the GC
  -- treats every sticker as a live reference.
  CREATE TABLE IF NOT EXISTS user_stickers (
    id TEXT PRIMARY KEY NOT NULL,
    asset_ref TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_user_stickers_created_at ON user_stickers(created_at DESC);
`;
