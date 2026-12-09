/** The SQL text of each schema migration. Migration 008 has no SQL: its data backfill is code (see migrations.ts). */

// Inlined migration 001 (same as Rust backend, minus deprecated Phase 0-D columns)
export const MIGRATION_001 = `
CREATE TABLE IF NOT EXISTS patients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  date_of_birth TEXT,
  sex TEXT DEFAULT 'unknown',
  ethnicity TEXT,
  referral_reason TEXT,
  clinician_key TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pedigrees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  patient_id INTEGER REFERENCES patients(id),
  canvas_data TEXT,
  canvas_hash TEXT,
  notes TEXT,
  creator_key TEXT,
  creator_signature TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS pedigree_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedigree_id INTEGER NOT NULL REFERENCES pedigrees(id),
  version_number INTEGER NOT NULL DEFAULT 1,
  label TEXT,
  canvas_data TEXT NOT NULL,
  canvas_hash TEXT,
  thumbnail TEXT,
  saver_key TEXT,
  saver_signature TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  subject TEXT NOT NULL,
  actor_key TEXT,
  actor_signature TEXT,
  timestamp TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS app_preferences (
  device_id TEXT PRIMARY KEY,
  theme TEXT NOT NULL DEFAULT 'clinical',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS local_profiles (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  role_label TEXT NOT NULL DEFAULT '',
  public_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_patients_name ON patients(last_name, first_name);
CREATE INDEX IF NOT EXISTS idx_pedigrees_patient_id ON pedigrees(patient_id);
CREATE INDEX IF NOT EXISTS idx_pedigrees_creator_key ON pedigrees(creator_key);
CREATE INDEX IF NOT EXISTS idx_pedigrees_updated_at ON pedigrees(updated_at);
CREATE INDEX IF NOT EXISTS idx_pedigree_versions_pedigree_id ON pedigree_versions(pedigree_id, version_number);
CREATE INDEX IF NOT EXISTS idx_pedigree_versions_saver_key ON pedigree_versions(saver_key);
CREATE INDEX IF NOT EXISTS idx_activity_log_timestamp ON activity_log(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_activity_log_actor_key ON activity_log(actor_key);
`;

// Inlined migration 002 (clinical annotations)
export const MIGRATION_002 = `
CREATE TABLE IF NOT EXISTS pedigree_node_annotations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedigree_id INTEGER NOT NULL REFERENCES pedigrees(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL,
  hpo_terms TEXT,
  omim_ids TEXT,
  variant_hgvs TEXT,
  test_results TEXT,
  clinical_notes TEXT,
  affected_status TEXT DEFAULT 'unknown',
  carrier_status TEXT DEFAULT 'unknown',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_node_annotations_pedigree ON pedigree_node_annotations(pedigree_id, node_id);

CREATE TABLE IF NOT EXISTS pedigree_phenotypes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedigree_id INTEGER NOT NULL REFERENCES pedigrees(id) ON DELETE CASCADE,
  condition_name TEXT NOT NULL,
  omim_id TEXT,
  hpo_terms TEXT,
  inheritance_mode TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pedigree_phenotypes_pedigree ON pedigree_phenotypes(pedigree_id);
`;

// Inlined migration 003: Drop deprecated Phase 0-D columns and tables.
// For databases created after this migration, these columns won't exist,
// so we skip DROP COLUMN (not supported in sql.js SQLite < 3.35).
export const MIGRATION_003 = `
DROP INDEX IF EXISTS idx_pedigrees_share_token;
DROP TABLE IF EXISTS users;
`;

// Inlined migration 004: Share log for HIPAA audit trail
export const MIGRATION_004 = `
CREATE TABLE IF NOT EXISTS share_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedigree_id INTEGER NOT NULL REFERENCES pedigrees(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  recipient_public_key TEXT,
  role TEXT NOT NULL DEFAULT 'viewer',
  encrypted_by_key TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_share_log_pedigree ON share_log(pedigree_id);
CREATE INDEX IF NOT EXISTS idx_share_log_action ON share_log(action);
CREATE INDEX IF NOT EXISTS idx_share_log_created_at ON share_log(created_at DESC);
`;

// Inlined migration 005: Shortlink mapping for share tokens
export const MIGRATION_005 = `
CREATE TABLE IF NOT EXISTS share_links (
  short_code TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_share_links_created_at ON share_links(created_at DESC);
`;

// Inlined migration 006: Denormalized version node/couple counts
export const MIGRATION_006 = `
ALTER TABLE pedigree_versions ADD COLUMN nodes_count INTEGER DEFAULT 0;
ALTER TABLE pedigree_versions ADD COLUMN couple_count INTEGER DEFAULT 0;
`;

// Migration 008: data only. The counts are worked out in code, because the couple
// edge types come from couple-edge-types.json, which SQL cannot read. Mirrors
// lib/db/migrations/008_backfill_version_counts.sql.
export const MIGRATION_008 = `
-- Data backfill for pedigree_versions.nodes_count and couple_count (see backfillVersionCounts).
`;
