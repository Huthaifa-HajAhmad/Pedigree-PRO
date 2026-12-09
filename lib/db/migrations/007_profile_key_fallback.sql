-- ============================================================================
-- profile_key_fallback (device-only, never synced)
-- ============================================================================
-- Holds a profile's private key when the OS keychain cannot store it, for
-- example on Linux without a Secret Service. The table lives inside the
-- encrypted database, so the key is encrypted at rest like the rest of the data.
CREATE TABLE IF NOT EXISTS profile_key_fallback (
  profile_id   TEXT PRIMARY KEY REFERENCES local_profiles(id) ON DELETE CASCADE,
  private_key  TEXT NOT NULL,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
