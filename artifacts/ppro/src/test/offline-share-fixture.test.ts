import { describe, it, expect, beforeAll, vi } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  initDb,
  create_pedigree,
  share_pedigree,
  decode_shared_pedigree,
  storeProfilePrivateKey,
} from "@workspace/browser-backend";
import { generateEd25519Keypair } from "@workspace/crypto";

/**
 * Cross-build fixture. The browser build creates offline share links here; the
 * desktop build reads the same links in `share_link` (src-tauri/src/share_link.rs).
 * Run once with WRITE_OFFLINE_SHARE_FIXTURE=1 to regenerate the committed file.
 */
const FIXTURE_PATH = resolve(__dirname, "fixtures/offline-share-links.json");
const CANVAS = JSON.stringify({ nodes: [{ id: "n1", type: "male", x: 10, y: 10 }], edges: [], annotations: [] });
const SYMMETRIC_TITLE = "Cross-build symmetric link";
const SEALED_TITLE = "Cross-build sealed link";

interface OfflineShareFixture {
  symmetric: { fragment: string; title: string };
  sealed: { fragment: string; private_key: string; title: string };
}

/** Returns the fragment of a share URL, decoded the way the app reads it. */
function fragmentOf(shareUrl: string): string {
  return decodeURIComponent(new URL(shareUrl).hash.slice(1));
}

/** Creates both kinds of offline link with the browser's own share code. */
async function buildFixture(): Promise<OfflineShareFixture> {
  // Pretend the relay is unreachable so share_pedigree takes the offline path.
  vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
  try {
    const symmetricId = create_pedigree({ title: SYMMETRIC_TITLE, canvas_data: CANVAS, creator_key: "anonymous" }).id;
    const symmetric = await share_pedigree({ pedigree_id: symmetricId, recipient_key: "anonymous" });

    const recipient = await generateEd25519Keypair();
    const sealedId = create_pedigree({ title: SEALED_TITLE, canvas_data: CANVAS, creator_key: "anonymous" }).id;
    const sealed = await share_pedigree({ pedigree_id: sealedId, recipient_key: recipient.publicKey });

    return {
      symmetric: { fragment: fragmentOf(symmetric.share_url), title: SYMMETRIC_TITLE },
      sealed: { fragment: fragmentOf(sealed.share_url), private_key: recipient.privateKey, title: SEALED_TITLE },
    };
  } finally {
    vi.unstubAllGlobals();
  }
}

describe("offline share link fixture (browser build)", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("regenerates the committed fixture when WRITE_OFFLINE_SHARE_FIXTURE is set", async () => {
    if (!process.env.WRITE_OFFLINE_SHARE_FIXTURE) return;
    const fixture = await buildFixture();
    writeFileSync(FIXTURE_PATH, `${JSON.stringify(fixture, null, 2)}\n`);
  });

  it("the browser build opens both committed links", async () => {
    const fixture = JSON.parse(readFileSync(FIXTURE_PATH, "utf8")) as OfflineShareFixture;

    const symmetric = await decode_shared_pedigree({
      share_token: "Zq9Zq9Zq",
      fallback_token: fixture.symmetric.fragment,
    });
    expect(symmetric.encrypted).toBe(false);
    expect(symmetric.title).toBe(fixture.symmetric.title);

    await storeProfilePrivateKey("fixture-recipient", fixture.sealed.private_key);
    const sealed = await decode_shared_pedigree({
      share_token: "Zq9Zq9Zr",
      fallback_token: fixture.sealed.fragment,
    });
    expect(sealed.encrypted).toBe(false);
    expect(sealed.title).toBe(fixture.sealed.title);
  });
});
