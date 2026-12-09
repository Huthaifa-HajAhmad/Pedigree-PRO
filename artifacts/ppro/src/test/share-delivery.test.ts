import { describe, it, expect, beforeAll, afterEach, vi } from "vitest";
import { create_pedigree } from "../../../../lib/browser-backend/src/commands/pedigreeCommands";
import { share_pedigree } from "../../../../lib/browser-backend/src/commands/sharing/share";
import { initDb } from "../../../../lib/browser-backend/src/db/init";

const CANVAS = JSON.stringify({ nodes: [{ id: "n1", type: "male", x: 10, y: 10 }], edges: [], annotations: [] });
const RELAY_TOKEN = "Relay0123456789abcdefgh";
const JSON_HEADERS = { "Content-Type": "application/json" };

describe("share_pedigree reports how the link was delivered", () => {
  let pedigreeId: number;

  beforeAll(async () => {
    await initDb();
    pedigreeId = create_pedigree({ title: "Delivery Pedigree", canvas_data: CANVAS, creator_key: "anonymous" }).id;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports a relay link when the relay accepts the share", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ share_token: RELAY_TOKEN, revoke_token: "revoke-value", expires_at: "2030-01-01T00:00:00.000Z" }),
          { status: 200, headers: JSON_HEADERS },
        ),
      ),
    );

    const result = await share_pedigree({ pedigree_id: pedigreeId, recipient_key: "anonymous" });

    expect(result.delivery).toBe("relay");
    expect(result.relay_error).toBeUndefined();
    expect(result.share_token).toBe(RELAY_TOKEN);
  });

  it("reports an offline link and the reason when the relay cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));

    const result = await share_pedigree({ pedigree_id: pedigreeId, recipient_key: "anonymous" });

    expect(result.delivery).toBe("offline");
    expect(result.relay_error).toBe("Failed to fetch");
    expect(result.share_url).toContain("#token=");
  });

  it("reports the relay's own error when the relay refuses the share", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "Server error" }), { status: 500, headers: JSON_HEADERS })),
    );

    const result = await share_pedigree({ pedigree_id: pedigreeId, recipient_key: "anonymous" });

    expect(result.delivery).toBe("offline");
    expect(result.relay_error).toBe("Relay error: Server error");
  });
});
