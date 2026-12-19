import type { BrowserContext } from "@playwright/test";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

/** An in-memory stand-in for the relay, so no test data ever reaches the real one. */
export class FakeRelay {
  readonly shares = new Map<string, { ciphertext: string; revokeToken: string; reply?: string }>();
  online = true;

  private answer(path: string, body: Record<string, string>): { status: number; json?: unknown } {
    if (path === "share") {
      const token = `FakeShareToken${String(this.shares.size + 1).padStart(8, "0")}`;
      const revokeToken = `Revoke${token}`;
      this.shares.set(token, { ciphertext: body.ciphertext!, revokeToken });
      const expires_at = new Date(Date.now() + Number(body.ttl_hours) * 3_600_000).toISOString();
      return { status: 200, json: { share_token: token, revoke_token: revokeToken, expires_at } };
    }
    const share = this.shares.get(body.share_token!);
    if (!share) return { status: 404, json: { error: "Share token not found or expired" } };
    if (path === "receive") return { status: 200, json: { ciphertext: share.ciphertext, encrypted_key: "" } };
    if (path === "reply") {
      if (share.reply) return { status: 409, json: { error: "This share already has a reply" } };
      share.reply = body.ciphertext;
      return { status: 200, json: { saved: true } };
    }
    if (body.revoke_token !== share.revokeToken) return { status: 401, json: { error: "Unauthorized" } };
    if (path === "read") return { status: 200, json: { ciphertext: share.reply ?? null } };
    this.shares.delete(body.share_token!);
    return { status: 204 };
  }

  async attach(context: BrowserContext): Promise<void> {
    await context.route("**/api/relay/**", async (route) => {
      const request = route.request();
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
      if (!this.online) return route.abort("internetdisconnected");
      const { status, json } = this.answer(request.url().split("/").pop()!, request.postDataJSON());
      return route.fulfill({ status, headers: CORS, ...(json === undefined ? {} : { json }) });
    });
  }
}
