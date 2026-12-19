-- Colleagues the clinician shares pedigrees with.
--
-- A row starts as an invite: `invite` holds its secrets (JSON) and `public_key` is
-- empty. When the colleague accepts, `public_key` is filled and `invite` is cleared.
-- `own_key` is the profile key the colleague received, needed for the check code.
-- `verified` is 1 after both people compared that code.

CREATE TABLE IF NOT EXISTS colleagues (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  display_name  TEXT NOT NULL,
  public_key    TEXT UNIQUE,
  own_key       TEXT NOT NULL,
  verified      INTEGER NOT NULL DEFAULT 0,
  invite        TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
