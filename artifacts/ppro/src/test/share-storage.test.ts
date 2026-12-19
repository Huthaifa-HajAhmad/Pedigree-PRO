import { encryptDraft } from "@workspace/api-client-react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  addShareLink,
  isSelfContained,
  loadShareLinks,
  removeShareLink,
  type ShareLinkRecord,
} from "@/components/share/share-storage";

const KEY = "ppro:active_share:7";
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

function link(token: string, extra: Partial<ShareLinkRecord> = {}): ShareLinkRecord {
  return {
    token,
    shareUrl: `https://app.example/share/${token}#key=secret-${token}`,
    revokeToken: `revoke-${token}`,
    expiresAt: inDays(7),
    createdAt: inDays(0),
    ...extra,
  };
}

describe("stored share links", () => {
  beforeEach(() => localStorage.clear());

  it("keeps every link of a pedigree, newest first, so each one can be revoked", async () => {
    await addShareLink(7, link("first"));
    await addShareLink(7, link("second"));
    expect((await loadShareLinks(7)).map((l) => [l.token, l.revokeToken])).toEqual([
      ["second", "revoke-second"],
      ["first", "revoke-first"],
    ]);

    removeShareLink(7, "second");
    expect((await loadShareLinks(7)).map((l) => l.token)).toEqual(["first"]);
    expect(await loadShareLinks(8)).toEqual([]);
  });

  it("never writes a key or a revoke code in readable form", async () => {
    await addShareLink(7, link("first", { recipientKey: "colleague" }));
    const stored = localStorage.getItem(KEY)!;
    expect(stored).not.toMatch(/secret|revoke-|colleague/);
  });

  it("drops links that have expired", async () => {
    await addShareLink(7, link("old", { expiresAt: inDays(-1) }));
    await addShareLink(7, link("new"));
    expect((await loadShareLinks(7)).map((l) => l.token)).toEqual(["new"]);
  });

  it("takes over the single record saved by the last version", async () => {
    const sealed = await encryptDraft(JSON.stringify({ shareUrl: "https://a/share/v2#key=x", revokeToken: "r2" }));
    localStorage.setItem(KEY, JSON.stringify({ v: 2, token: "v2", expiresAt: inDays(3), sealed }));
    await addShareLink(7, link("new"));

    const links = await loadShareLinks(7);
    expect(links.map((l) => [l.token, l.revokeToken])).toEqual([
      ["new", "revoke-new"],
      ["v2", "r2"],
    ]);
  });

  it("encrypts the readable record saved by the first version", async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        token: "v1",
        shareUrl: "https://a/share/v1#key=plain",
        revokeToken: "r1",
        expiresAt: inDays(3),
      }),
    );
    expect((await loadShareLinks(7))[0]).toMatchObject({ token: "v1", revokeToken: "r1" });
    expect(localStorage.getItem(KEY)).not.toContain("plain");
  });

  it("keeps an old link that holds the whole pedigree, because it never expires", async () => {
    const token = "H4sI".repeat(40);
    await addShareLink(7, link(token, { expiresAt: inDays(-30), revokeToken: undefined }));
    const [kept] = await loadShareLinks(7);
    expect(kept).toBeDefined();
    expect(isSelfContained(kept!)).toBe(true);
    expect(kept!.expiresAt).toBeUndefined();
  });

  it("survives damaged data", async () => {
    localStorage.setItem(KEY, "{not json");
    expect(await loadShareLinks(7)).toEqual([]);
    localStorage.setItem(KEY, JSON.stringify({ v: 3, links: [{ token: "x", sealed: "broken" }, null] }));
    expect(await loadShareLinks(7)).toEqual([]);
  });
});
