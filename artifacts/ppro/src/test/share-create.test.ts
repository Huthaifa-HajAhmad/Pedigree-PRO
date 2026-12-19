import { createShareLink, revokeShareLink } from "@workspace/api-client-react";
import { create_pedigree, decode_shared_pedigree, initDb } from "@workspace/browser-backend";
import { generateEd25519Keypair } from "@workspace/crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { query } from "../../../../lib/browser-backend/src/db";

const TOKEN = "AbCdEfGhIjKlMnOpQrStUv";
const sender = { key: "sender-key", name: "Dr. Ada Example" };

let pedigreeId: number;
let input: Parameters<typeof createShareLink>[0];

function relay(respond: (path: string, body: Record<string, unknown>) => Response) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit) =>
    respond(String(url).split("/").pop()!, JSON.parse(String(init.body))),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const loggedActions = () =>
  query<{ action: string; recipient_public_key: string | null }>(
    "SELECT action, recipient_public_key FROM share_log ORDER BY id",
  );

beforeAll(async () => {
  await initDb();
  pedigreeId = create_pedigree({ title: "Family A", canvas_data: '{"nodes":[],"edges":[]}', creator_key: "me" }).id;
  input = {
    pedigreeId,
    recipientKey: "",
    sender,
    includeVersions: false,
    ttlHours: 24,
    appUrl: "https://app.example",
  };
});

afterEach(() => vi.unstubAllGlobals());

describe("creating a share link", () => {
  it("uploads only encrypted text, keeps the key after #, and the link opens again", async () => {
    let stored = "";
    const fetchMock = relay((path, body) => {
      if (path === "share") stored = String(body.ciphertext);
      return Response.json(
        path === "share"
          ? { share_token: TOKEN, revoke_token: "rev", expires_at: "2030-01-01T00:00:00Z" }
          : { ciphertext: stored, encrypted_key: "" },
      );
    });

    const link = await createShareLink(input);
    const [address, fragment] = link.shareUrl.split("#");
    expect(address).toBe(`https://app.example/share/${TOKEN}`);
    expect(link).toMatchObject({ token: TOKEN, revokeToken: "rev", expiresAt: "2030-01-01T00:00:00Z" });

    const sent = String(fetchMock.mock.calls[0]![1].body);
    expect(JSON.parse(sent).ttl_hours).toBe(24);
    expect(sent).not.toContain(fragment!.slice("key=".length));

    const view = await decode_shared_pedigree({ share_token: TOKEN, fallback_token: fragment });
    expect(view).toMatchObject({ title: "Family A", sender_name: "Dr. Ada Example" });
    expect(loggedActions().at(-1)).toEqual({ action: "shared", recipient_public_key: null });
  });

  it("puts no key in a link that is locked to one person", async () => {
    relay(() => Response.json({ share_token: TOKEN, revoke_token: "rev" }));
    const { publicKey } = await generateEd25519Keypair();
    const link = await createShareLink({ ...input, recipientKey: publicKey });
    expect(link.shareUrl).not.toContain("#");
    expect(loggedActions().at(-1)).toEqual({ action: "shared", recipient_public_key: publicKey });
  });

  it.each([
    [413, "Payload exceeds maximum allowed size (2 MB)", /too large/],
    [429, "Rate limit exceeded. Please try again later.", /Wait a minute/],
    [500, "Internal relay error", /could not be reached/],
  ])("gives no link when the relay answers %i, and says why", async (status, error, expected) => {
    const before = loggedActions().length;
    relay(() => Response.json({ error }, { status }));
    await expect(createShareLink(input)).rejects.toThrow(expected);
    expect(loggedActions()).toHaveLength(before);
  });

  it("gives no link without a connection", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(createShareLink(input)).rejects.toThrow(/could not be reached/);
  });
});

describe("revoking a share link", () => {
  const revokeInput = () => ({ pedigreeId, token: TOKEN, revokeToken: "rev", senderKey: sender.key });

  it("deletes it from the relay and writes it to the log", async () => {
    const fetchMock = relay(() => new Response(null, { status: 204 }));
    await expect(revokeShareLink(revokeInput())).resolves.toBe("revoked");
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1].body))).toEqual({ share_token: TOKEN, revoke_token: "rev" });
    expect(loggedActions().at(-1)?.action).toBe("revoked");
  });

  it("accepts a link that is already gone", async () => {
    const before = loggedActions().length;
    relay(() => Response.json({ error: "Share token not found or expired" }, { status: 404 }));
    await expect(revokeShareLink(revokeInput())).resolves.toBe("already-gone");
    expect(loggedActions()).toHaveLength(before);
  });

  it("reports a failure, so the sender knows the link still works", async () => {
    relay(() => Response.json({ error: "Unauthorized: invalid revoke token" }, { status: 401 }));
    await expect(revokeShareLink(revokeInput())).rejects.toThrow();
  });
});
