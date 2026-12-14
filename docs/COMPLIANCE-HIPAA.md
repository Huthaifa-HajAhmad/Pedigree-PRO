# HIPAA Technical Safeguards — Pedigree PRO Compliance Mapping

**Document Version:** 1.1  
**Date:** 2026-12-14  
**Status:** Active (Local-First Desktop & Browser)  
**References:** ADR-001, ADR-003, ADR-004

---

## 1. Scope

Pedigree PRO is designed as a **medical device component** for clinical genetics workflows (pedigree visualization and risk calculation). While not a Covered Entity itself, it demonstrates HIPAA Technical Safeguards (§164.312) for institutions that deploy it with Protected Health Information (PHI).

---

## 2. Access Control (§164.312(a)(1))

| Requirement                | Implementation                                                                                                                           | Evidence                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Unique user identification | Ed25519 keypair per local profile provides cryptographic unique identification                                                           | `local_profiles` table: UUID + Ed25519 public key (ADR-001 §3.1) |
| Emergency access procedure | Database encrypted with SQLite3 Multiple Ciphers in SQLCipher 4 compatibility mode; master secret in OS keychain accessible via OS login | `db.rs` §key derivation                                          |
| Automatic logoff           | No persistent server sessions; database connection closes when app exits; optional inactivity auto-lock modal in UI                      | Tauri lifecycle & `AutoLockModal.tsx`                            |

---

## 3. Audit Controls (§164.312(b))

| Requirement                     | Implementation                                                                                                                                                                                             | Evidence                                     |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Record and examine PHI activity | `activity_log` records pedigree create, update, delete, and import events plus profile changes with timestamps. Entries are not individually signed, and version saves/key rotation are tracked separately | ADR-002 §2.1.5; section 9 below              |
| Tamper evidence                 | `canvas_hash` (SHA-256) stored with every pedigree and version; Ed25519 creator and saver signatures record provenance                                                                                     | `signatures.rs`: `hash_sha256()`, `verify()` |
| Audit export                    | `.ppro` format exports a pedigree with its full version history and provenance                                                                                                                             | `export.rs`: `export_pedigree_ppro()`        |

---

## 4. Integrity (§164.312(c)(1))

| Requirement                          | Implementation                                                                                                                            | Evidence                                                                   |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Protect PHI from improper alteration | Per-page HMAC-SHA512 via SQLite3 Multiple Ciphers (SQLCipher 4 format); `canvas_hash` on every pedigree version                           | ADR-003 §3.3                                                               |
| Signature verification               | Ed25519 signatures on pedigrees and versions; verified against raw payload bytes on `.ppro` import across both desktop and browser builds | `signatures.rs`: `verify()`, `import_native.rs`, `importExportCommands.ts` |
| Content hashing                      | SHA-256 of `canvas_data` stored as `canvas_hash`; verified on `.ppro` import                                                              | `commands.rs`: `create_pedigree()`, `save_version()`, `import_native.rs`   |

---

## 5. Person or Entity Authentication (§164.312(d))

| Requirement                  | Implementation                                                                                                                     | Evidence                                |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Verify entity seeking access | Zero-knowledge relay: recipient must possess the link secret (URL fragment) or matching profile private key to decrypt shared data | ADR-001 §3.3: Encrypted Capability URLs |

---

## 6. Transmission Security (§164.312(e)(1))

| Requirement                                           | Implementation                                                                                                                           | Evidence                                       |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Guard against unauthorized access during transmission | Sharing payloads are end-to-end encrypted (ephemeral AES-256-GCM or sealed-box key encryption); the stateless relay sees only ciphertext | `relay.rs`, `sharingCommands.ts`, `lib/crypto` |
| TLS for relay                                         | Cloudflare Workers default TLS 1.3                                                                                                       | `services/relay/src/index.ts`                  |

---

## 7. Encryption at Rest (§164.312(a)(2)(iv))

| Requirement         | Implementation                                                                                                                                   | Evidence                                 |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| Encrypt PHI at rest | Desktop: SQLite3 Multiple Ciphers in SQLCipher 4 mode (AES-256-CBC + HMAC-SHA512 page integrity). Browser: AES-256-GCM encrypted IndexedDB vault | `db.rs`, `lib/browser-backend/src/db.ts` |
| Key derivation      | PBKDF2-HMAC-SHA512 (256,000 iterations) from OS keychain master secret (desktop) or optional passphrase (browser)                                | `db.rs`, `crypto-store.ts`               |
| Key storage         | OS-native keychain via `keyring` crate with atomic file fallback (`data.key`) on desktop; Web Crypto / IndexedDB on browser                      | `db.rs` §get_or_create_master_secret     |
| Key rotation        | Crash-safe `data.key.pending` journaled `PRAGMA rekey` with automatic backup re-keying and startup recovery                                      | `db.rs` §rotate_encryption_key           |

---

## 8. Data Backup & Disaster Recovery

| Requirement       | Implementation                                                                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Encrypted backup  | `backup_database()` checkpoints the transaction log and copies the SQLCipher-compatible encrypted database to a timestamped file in `backups/` directory |
| Restore procedure | `restore_database()` creates safety backup before overwriting current database                                                                           |
| Offsite backup    | Clinician-managed: copy backup files to network share or encrypted removable media                                                                       |

---

## 9. Audit Log Reference

All HIPAA-relevant events are recorded in `activity_log`:

| Event            | Action            | Evidence                                          |
| ---------------- | ----------------- | ------------------------------------------------- |
| Pedigree created | `created`         | `creator_key`, `creator_signature`, `canvas_hash` |
| Pedigree updated | `updated`         | `actor_key`, timestamp                            |
| Pedigree deleted | `deleted`         | Subject title preserved                           |
| Version saved    | `save_version`    | `saver_key`, `saver_signature`, `canvas_hash`     |
| Profile created  | `profile_created` | `public_key` (actor)                              |
| Profile deleted  | `profile_deleted` | Display name preserved                            |
| Import (native)  | `imported`        | Source filename                                   |
| Import (legacy)  | `legacy_import`   | Record counts, migration profile key              |
| Key rotated      | `key_rotated`     | Timestamp                                         |

---

## 10. Breach Notification Readiness

- Database is encrypted at rest → lost/stolen device does not expose PHI
- Sharing payloads are end-to-end encrypted → relay compromise does not expose PHI
- Audit log enables identification of affected records
- Export format (.ppro) enables patient data access requests
- `DELETE` + `VACUUM` enables right to erasure
