# Pedigree PRO — Infrastructure & Zero-Cost Deployment Roadmap

**Document Version:** 1.1  
**Date:** 2026-05-03 (corrected 2026-12)  
**Status:** Historical design record — see "Current architecture" below for what is actually implemented

> **Correction:** this document was written while a Postgres/`DATABASE_URL` server
> mode still existed. That mode has been removed; Pedigree PRO is now strictly
> serverless and local-first. Statements below that mention `DATABASE_URL`,
> `@vercel/sqlite`, OPFS, a localhost REST API, or `~/.haploclinical` are **not**
> current. The authoritative architecture summary lives in
> [`AGENTS.md`](./AGENTS.md#architecture).
>
> **Current architecture (short):**
>
> | Runtime            | Storage                                                                             | Crypto                                                                        | Frontend → backend                    |
> | ------------------ | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------- |
> | Tauri desktop      | SQLite3 Multiple Ciphers (`data.db`, SQLCipher 4 compatibility) in the app data dir | SQLCipher at rest; OS keychain (or `data.key` fallback) for the master secret | Tauri IPC `invoke`                    |
> | Browser standalone | sql.js WASM in memory, encrypted blob in IndexedDB                                  | AES-256-GCM + Web Crypto, Ed25519 via `@noble/ed25519`                        | `@workspace/browser-backend` commands |
>
> There is no HTTP API, no `DATABASE_URL`, and no server-side component. The only
> optional network piece is the stateless Cloudflare Worker relay in
> `services/relay/`, which stores end-to-end encrypted ciphertext only.

---

## 1. Platform Decontamination (Phase 0-0.1 — Complete)

All Replit-specific deployment artifacts have been removed from the repository.

### Removed Artifacts

| Artifact                                                  | Type                                                               | Disposition |
| --------------------------------------------------------- | ------------------------------------------------------------------ | ----------- |
| `artifacts/api-server/.replit-artifact/artifact.toml`     | Replit API service config (port 8080, health check `/api/healthz`) | ✅ Deleted  |
| `artifacts/haplopainter/.replit-artifact/artifact.toml`   | Replit web service config (port 23977, React/Vite skill)           | ✅ Deleted  |
| `artifacts/mockup-sandbox/.replit-artifact/artifact.toml` | Replit design preview config (port 8081, `/__mockup`)              | ✅ Deleted  |
| `.replit`                                                 | Replit workspace config (empty)                                    | ✅ Deleted  |
| `.replitignore`                                           | Replit deploy ignore filter                                        | ✅ Deleted  |
| `replit.md`                                               | Replit documentation placeholder (empty)                           | ✅ Deleted  |
| `.kilo/plans/`                                            | Replit Agent planning metadata                                     | ✅ Deleted  |

### Retained (Platform-Agnostic)

| Artifact                                          | Rationale                                                                                                                                                                                                                    |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/post-merge.sh` / `.cmd` / `.ps1` / `.js` | Generic `pnpm install --frozen-lockfile` after a merge — no Replit coupling, no database step (migrations run inside the app).                                                                                               |
| Git history                                       | Commit author emails (`@users.noreply.replit.com`) and `Replit-Commit-*` trailers remain in history. These are cosmetic and have zero runtime impact. No rebase needed unless public repository history grooming is desired. |

### Preventative Measure

`.gitignore` updated to permanently exclude Replit artifacts (`.kilo/`, `.replit`, `.replitignore`, `replit.md`, `**/.replit-artifact/`).

---

## 2. Environment Variable Audit (Phase 0-0.2 — Complete)

The shipped application reads no configuration from the environment at runtime:
storage and encryption are device-local. The only environment variables anyone
needs to set are optional build-time overrides for the static web build.

| Variable                | Used In                                              | Purpose                                                                 | Required?                  |
| ----------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------- |
| `VITE_RELAY_URL`        | `lib/browser-backend/src/commands/relayCommands.ts`  | Endpoint of the self-hostable zero-knowledge relay used for share links | Optional (bundled default) |
| `VITE_PUBLIC_APP_URL`   | `artifacts/ppro/src/components/share/share-utils.ts` | Base URL printed into generated share links                             | Optional                   |
| `BASE_URL`              | Vite (read via `import.meta.env.BASE_URL`)           | Static asset base path when hosted under a sub-path                     | Optional (Vite default)    |
| `npm_config_user_agent` | `scripts/preinstall.js`                              | Enforces pnpm as the package manager                                    | Build-time                 |

`lib/db/` still contains a Drizzle/better-sqlite3 adapter that reads
`DATABASE_URL`/`SQLITE_FILE`, but nothing in the application imports it; the SQL
migrations it ships are the ones the Rust backend embeds. Treat those variables as
dead configuration — do not reintroduce a `DATABASE_URL`-driven mode.

### Key Finding

`.env.example` documents only the optional `VITE_*` overrides above:

```
# VITE_RELAY_URL=https://pedigree-relay.example.workers.dev
# VITE_PUBLIC_APP_URL=https://pedigree-pro.pages.dev
```

No hosted-database or server-port variables exist. The codebase has **zero runtime
dependency on any server or hosting platform.**

---

## 3. Zero-Cost Infrastructure Roadmap (Phase 0-0.3)

### 3.1 Guiding Principles

1. **Local-First by Default:** The application runs entirely on a clinician's workstation. No cloud server is required for core functionality.
2. **Zero Mandatory Accounts:** No centralized user database. Identity is device-bound or ephemeral-token-based.
3. **Encrypted Data-at-Rest:** The local database is encrypted — SQLCipher-compatible SQLite in the desktop app, AES-256-GCM over the sql.js image in the browser.
4. **Optional Peer-to-Peer Sharing:** Colleague collaboration uses encrypted export/import or an encrypted relay — never plaintext on a server.
5. **Free Tier Only:** Any external service used must operate within a free tier (Cloudflare Workers, GitHub Pages, Fly.io free allowance, etc.).

### 3.2 Primary Distribution: Tauri Desktop Application

```
┌──────────────────────────────────────────────────────────┐
│                    Tauri Desktop App                      │
│                                                          │
│  ┌──────────────────────┐  ┌──────────────────────────┐ │
│  │   Frontend (React)   │  │    Rust backend           │ │
│  │   Vite + Tailwind    │  │    (Tauri commands)       │ │
│  │                      │  │                           │ │
│  │   Pedigree Canvas    │  │  Tauri IPC (invoke)       │ │
│  │   Validation Engine  │  │  SQLite via rusqlite      │ │
│  │   Risk Calculator    │  │  SQLCipher 4 encryption   │ │
│  │   Export/Import      │  │  Device identity mgmt     │ │
│  │   Theme System       │  │  Encrypted export/import  │ │
│  └──────────────────────┘  └──────────────────────────┘ │
│                                                          │
│                   Local SQLite File                      │
│         Encrypted with SQLite3 Multiple Ciphers          │
│            <app data dir>/data.db (+ data.db-wal)        │
└──────────────────────────────────────────────────────────┘
```

**Cost:** $0/month  
**Platforms:** Windows (.msi), macOS (.dmg), Linux (.AppImage/.deb)  
**Rationale:** Tauri is the ideal vehicle for local-first clinical software. It bundles a Rust backend with the React frontend, giving direct filesystem access for SQLite, and supports auto-updates. No cloud server, no hosting costs, no database-as-a-service.

### 3.3 Secondary Distribution: Static Web Frontend (Browser-Only Mode)

For environments where desktop installation is blocked (locked-down hospital workstations, shared terminals), a browser-only mode using SQLite compiled to WebAssembly with IndexedDB persistence:

```
┌──────────────────────────────────────────────────────────┐
│           Browser (sql.js WASM Mode)                      │
│                                                          │
│  ┌──────────────────────────────────────────────────────┐│
│  │  React + Vite SPA (Static Files)                     ││
│  │  sql.js (WASM SQLite) in memory                      ││
│  │  AES-256-GCM encrypted blob → IndexedDB              ││
│  │  Web Crypto + @noble/ed25519 for keys/signatures     ││
│  │  All logic runs client-side                          ││
│  └──────────────────────────────────────────────────────┘│
│                                                          │
│  Hosted on: GitHub Pages or Cloudflare Pages (Free Tier) │
│  Cost: $0/month                                          │
└──────────────────────────────────────────────────────────┘
```

**Cost:** $0/month  
**Limitations:** No native filesystem access; sharing requires the relay service.  
**Use Case:** Quick access / demo mode / locked-down workstations.

### 3.4 Peer-to-Peer Sharing: Encrypted Relay Service

For colleague-to-colleague sharing without a central server:

```
┌──────────────┐                              ┌──────────────┐
│  Clinician A  │                              │  Clinician B  │
│  (Tauri App)  │                              │  (Tauri App)  │
│               │                              │               │
│  1. Exports   │                              │  5. Decrypts  │
│     pedigree  │                              │     & imports │
│     ┌───┐     │                              │     ┌───┐     │
│     │🔒 │────>│  2. Encrypted blob           │────>│🔓 │     │
│     └───┘     │     via relay                │     └───┘     │
│               │                              │               │
└───────────────┘                              └───────────────┘
                         │
                    ┌────┴────┐
                    │  Relay   │
                    │ (Cloudflare
                    │  Workers)
                    │          │
                    │ Sees only│
                    │ encrypted│
                    │ blobs    │
                    └─────────┘
```

**Relay Service:** Cloudflare Workers (free tier: 100,000 requests/day)  
**Cost:** $0/month  
**Encryption:** hybrid envelope encryption — an ephemeral Ed25519 keypair derives an AES-256-GCM key that seals the payload (`encryptForRecipient` in `@workspace/crypto`). The relay never holds private keys and stores ciphertext only.  
**Discovery:** Share tokens are short, revocable URLs; the symmetric key travels in the URL fragment (`#key=…`), which browsers never send to a server.  
**Colleague invites:** An invite is a share that holds only the sender's name and public key. The colleague leaves one encrypted reply of at most 8 KB (`/api/relay/reply`), and only the sender, who has the revoke token, can collect it (`/api/relay/reply/read`). Both are encrypted with the key in the link's fragment. The reply is deleted with the invite or expires with it. Someone who intercepts the link could answer first, so both people compare a 24-digit code by phone (`colleague-code.ts`).  
**Deployment order:** Invites need a relay that has the reply routes. Deploy the relay before or together with the app; self-hosted relays must be updated too.  
**Alternative:** For same-network collaboration without any relay, direct WebRTC LAN sharing connects peers locally.

### 3.5 Cost Analysis Matrix

| Component                    | Service                                       | Free Tier Limit                           | Projected Usage | Cost |
| ---------------------------- | --------------------------------------------- | ----------------------------------------- | --------------- | ---- |
| **Desktop App Distribution** | GitHub Releases                               | Unlimited                                 | N/A             | $0   |
| **Static Web Frontend**      | Cloudflare Pages / GitHub Pages               | Unlimited bandwidth (CF) / 100 GB/mo (GH) | < 10 GB/mo      | $0   |
| **Relay Service**            | Cloudflare Workers                            | 100,000 req/day, 10 ms CPU/req            | < 1,000 req/day | $0   |
| **STUN/TURN (WebRTC)**       | Google STUN (free) + Metered TURN (free tier) | 50 GB/mo                                  | < 1 GB/mo       | $0   |
| **Auto-Update Server**       | GitHub Releases API                           | 5,000 req/hr (unauthenticated)            | < 100 req/hr    | $0   |
| **Database**                 | SQLite (local)                                | N/A (local filesystem)                    | N/A             | $0   |
| **Authentication**           | None (Zero-Account)                           | N/A                                       | N/A             | $0   |
| **Monitoring/Observability** | Console logs only (local)                     | N/A                                       | N/A             | $0   |
| **CI/CD**                    | GitHub Actions                                | 2,000 min/mo (free)                       | ~500 min/mo     | $0   |

**Total Monthly Infrastructure Cost: $0.00**

### 3.6 What We Explicitly Do NOT Use

| Service                                   | Why Avoided                                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Supabase / Firebase / Auth0**           | Centralized auth contradicts the Zero-Account mandate                                                |
| **Neon / Turso / PlanetScale**            | Cloud databases centralize patient data — violates local-first privacy model                         |
| **Vercel / Netlify Serverless Functions** | Requires a server-side execution environment; Tauri + local Rust backend is superior for local-first |
| **AWS / GCP / Azure**                     | Enterprise cloud is unnecessary overhead for a desktop application with optional encrypted relay     |
| **Sentry / Datadog / LogRocket**          | Telemetry SaaS raises privacy concerns for clinical software; local-only logging suffices            |

### 3.7 Distribution Summary

```
Primary:   Tauri Desktop App (.msi / .dmg / .AppImage)
           └─ Rust backend + SQLite3 Multiple Ciphers
           └─ React/Vite frontend
           └─ Updates via GitHub Releases (manual download; no auto-updater yet)
           └─ Cost: $0

Secondary: Static Web App (GitHub Pages / Cloudflare Pages)
           └─ sql.js WASM + IndexedDB + Web Crypto
           └─ Cost: $0

Sharing:   Encrypted Relay (Cloudflare Workers)
           └─ ephemeral Ed25519 + AES-256-GCM envelope
           └─ OR WebRTC LAN sharing (no relay)
           └─ Cost: $0
```

---

## 4. Next Steps

| Phase   | Description                                                                 | Depends On           |
| ------- | --------------------------------------------------------------------------- | -------------------- |
| **0-A** | Trust Model Design (Device Identity, Encryption Strategy, Threat Model ADR) | Phase 0-0 (complete) |
| **0-B** | Pedigree Schema Re-engineering (remove user coupling, add content hashing)  | Phase 0-A decisions  |
| **0-C** | Database Strategy Finalization (SQLCipher integration, CRDT feasibility)    | Phase 0-A decisions  |
| **0-D** | Tauri Architecture Blueprint & Compliance Framework                         | Phase 0-C decisions  |
| **0-E** | Implementation Execution                                                    | All prior phases     |
