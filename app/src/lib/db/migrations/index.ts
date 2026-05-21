// Migration registry.
//
// Add a new entry whenever the schema bumps. Each step takes a v_(N-1)
// database to a v_N database; the runner stamps PRAGMA user_version on
// success. SCHEMA_VERSION is the latest version the app code expects —
// runMigrations() reads it as the upper bound.

import type { MigrationStep } from './runner';
import { v2 } from './v2';
import { v3 } from './v3';
import { v4 } from './v4';
import { v5 } from './v5';
import { v6 } from './v6';
import { v7 } from './v7';
import { v8 } from './v8';

/**
 * v0 → v1 — baseline.
 *
 * Establishes the initial PRAGMA user_version stamp. Pre-existing
 * installs already have the canonical schema (CREATE TABLE IF NOT
 * EXISTS in schema.ts is idempotent), so the migration body is empty;
 * it serves only as the "we have entered the migration system" marker.
 */
const v1: MigrationStep = async () => {
  // intentionally empty — see comment above.
};

export const MIGRATIONS: Record<number, MigrationStep> = {
  1: v1,
  2: v2,
  3: v3,
  4: v4,
  5: v5,
  6: v6,
  7: v7,
  8: v8,
};

/**
 * Highest version this build understands. Every device that opens the
 * DB will be migrated up to this number. Bumping this value without
 * adding a corresponding entry in MIGRATIONS is a runtime error.
 */
export const SCHEMA_VERSION = 8;
