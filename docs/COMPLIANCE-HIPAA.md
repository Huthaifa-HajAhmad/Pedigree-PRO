# HIPAA Technical Safeguards — Pedigree PRO Compliance Mapping

**Document Version:** 1.0  
**Date:** 2026-05-03  
**Status:** Phase 1  
**References:** ADR-001, ADR-003, ADR-004

---

## 1. Scope

Pedigree PRO is designed as a **medical device component** for clinical genetics workflows (pedigree visualization and risk calculation). While not a Covered Entity itself, it must demonstrate HIPAA Technical Safeguards (§164.312) for institutions that deploy it with Protected Health Information (PHI).

---

## 2. Access Control (§164.312(a)(1))

| Requirement | Implementation | Evidence |
|---|---|---|
| Unique user identification | Ed25519 keypair per local profile provides cryptographic unique identification | `local_profiles` table: UUID + Ed25519 public key (ADR-001 §3.1) |
| Emergency access procedure | Desktop database encrypted with SQLite3 Multiple Ciphers in SQLCipher 4 compatibility mode; master secret in the OS keychain, reachable through the OS login. A recovery screen offers retry, restore from backup, or start over when the database cannot be opened | `src-tauri/src/db/key_storage.rs`, `src/components/recovery/` |
| Automatic logoff | The app can lock itself after a period of inactivity; the database connection closes when the app exits | `src/hooks/use-inactivity-autolock.ts` |

---

## 3. Audit Controls (§164.312(b))

| Requirement | Implementation | Evidence |
|---|---|---|
| Record and examine PHI activity | `activity_log` records pedigree create, update, delete and import, and profile changes, with a timestamp. Entries are not signed, and version saves and key rotation are not logged | ADR-002 §2.1.5; section 9 below |
| Tamper evidence | `canvas_hash` (SHA-256) stored with every pedigree and version; Ed25519 creator and saver signatures record provenance | `signatures.rs`: `hash_sha256()`, `verify()` |
| Audit export | `.ppro` format exports a pedigree with its version history and provenance | `export.rs`: `export_pedigree_ppro()` |

---

## 4. Integrity (§164.312(c)(1))

| Requirement | Implementation | Evidence |
|---|---|---|
| Protect PHI from improper alteration | Per-page HMAC-SHA512 via SQLite3 Multiple Ciphers (SQLCipher 4 format); `canvas_hash` on every pedigree version | ADR-003 §3.3 |
| Signature verification | Ed25519 signatures on pedigrees and versions; checked when a `.ppro` file is imported | `signatures.rs`: `verify()`, `import_native/checks.rs` |
| Content hashing | SHA-256 of `canvas_data` stored as `canvas_hash`; compared when a file is imported, not on every read | `commands/pedigrees.rs`, `commands/versions.rs`, `import_native/checks.rs` |

---

## 5. Person or Entity Authentication (§164.312(d))

| Requirement | Implementation | Evidence |
|---|---|---|
| Verify entity seeking access | Zero-knowledge relay: recipient must possess private key to decrypt shared data | ADR-001 §3.3: Encrypted Capability URLs |

---

## 6. Transmission Security (§164.312(e)(1))

| Requirement | Implementation | Evidence |
|---|---|---|
| Guard against unauthorized access during transmission | Sharing payloads are end-to-end encrypted; the relay sees only ciphertext | `share_crypto.rs`, `relay.rs`, `lib/crypto` |
| TLS for relay | Cloudflare Workers default TLS 1.3 | `services/relay/src/index.ts` |

---

## 7. Encryption at Rest (§164.312(a)(2)(iv))

| Requirement | Implementation | Evidence |
|---|---|---|
| Encrypt PHI at rest | Desktop: SQLite3 Multiple Ciphers in SQLCipher 4 mode (AES-256-CBC with HMAC-SHA512 per page). Browser: AES-256-GCM over the database before it is written to IndexedDB. In the browser without a passphrase, the key is stored beside the data, so this hides the data but does not protect it from someone who can read the browser profile | `src-tauri/src/db/init.rs`, `lib/browser-backend/src/db/`, `crypto-store/db-key.ts` |
| Key derivation | Desktop: PBKDF2-HMAC-SHA512 (256,000 iterations) from the OS keychain master secret | `src-tauri/src/db/key_storage.rs` |
| Key storage | OS keychain through the `keyring` crate, with a key file as fallback (protected by Windows DPAPI on Windows) | `db/key_storage.rs`, `key_file.rs` |
| Key rotation | `PRAGMA rekey` on desktop, including local backups; the browser re-encrypts its records and database | `db/rotation.rs`, `lib/browser-backend/src/key-rotation.ts` |

---

## 8. Data Backup & Disaster Recovery

| Requirement | Implementation |
|---|---|
| Encrypted backup | `backup_database()` checkpoints the transaction log and copies the SQLCipher-compatible encrypted database to a timestamped file in `backups/` directory |
| Restore procedure | `restore_database()` creates safety backup before overwriting current database |
| Offsite backup | Clinician-managed: copy backup files to network share or encrypted removable media |

---

## 9. Audit Log Reference

These events are recorded in `activity_log`. Version saves (kept with `saver_key` and `saver_signature` in `pedigree_versions`), key rotation, backup, restore and erase are not logged there:

| Event | Action | Evidence |
|---|---|---|
| Pedigree created | `created` | `creator_key`, `creator_signature`, `canvas_hash` |
| Pedigree updated | `updated` | `actor_key`, timestamp |
| Pedigree deleted | `deleted` | Pedigree id, timestamp |
| Profile created | `profile_created` | `public_key` (actor) |
| Profile deleted | `profile_deleted` | Profile id, timestamp |
| Import (native) | `imported` | Source filename |

---

## 10. Breach Notification Readiness

- Database is encrypted at rest → lost/stolen device does not expose PHI
- Sharing payloads are end-to-end encrypted → relay compromise does not expose PHI
- Audit log enables identification of affected records
- Export format (.ppro) enables patient data access requests
- "Erase all data" removes the local database, keys, backups and quarantined copies, which supports the right to erasure. Deleting one record does not overwrite its old bytes in the database file