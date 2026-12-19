import {
  colleagueCheckCode,
  inviteUrl,
  openInviteOf,
  parseInviteLink,
  parseShareLink,
} from "@workspace/api-client-react";
import { delete_colleague, initDb, list_colleagues, save_colleague } from "@workspace/browser-backend";
import { generateEd25519Keypair } from "@workspace/crypto";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  acceptInvite,
  collectReply,
  createInvite,
  readInvite,
  removeColleague,
} from "../../../../lib/api-client-react/src/colleague-invites";
import relayWorker, { type KVNamespace } from "../../../../services/relay/src/index";

let ada: { key: string; name: string };
let bo: { key: string; name: string };
let stored: Map<string, string>;
let sent: string[];
let online: boolean;

/** Runs the real relay code, with its storage in memory. */
function startRelay() {
  stored = new Map();
  sent = [];
  online = true;
  const kv = {
    get: async (key: string) => stored.get(key) ?? null,
    put: async (key: string, value: string) => void stored.set(key, value),
    delete: async (key: string) => void stored.delete(key),
  } as KVNamespace;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (!online) throw new TypeError("Failed to fetch");
    sent.push(String(init.body));
    const headers = { ...(init.headers as Record<string, string>), "cf-connecting-ip": crypto.randomUUID() };
    return relayWorker.fetch(new Request(url, { method: "POST", headers, body: init.body }), { RELAY_KV: kv });
  });
}

/** Both people use the same test database here, so each side's list is emptied before the other one acts. */
async function clearColleagues() {
  for (const colleague of list_colleagues()) await delete_colleague({ id: colleague.id });
}

async function invite() {
  const row = await createInvite({ own: ada, colleagueName: "Bo from clinic" });
  const { token, linkKey } = openInviteOf(row)!;
  return { row, token, fragment: `key=${linkKey}` };
}

beforeAll(async () => {
  await initDb();
  ada = { key: (await generateEd25519Keypair()).publicKey, name: "Dr. Ada Example" };
  bo = { key: (await generateEd25519Keypair()).publicKey, name: "Dr. Bo Example" };
});
beforeEach(async () => {
  startRelay();
  await clearColleagues();
});
afterEach(() => vi.unstubAllGlobals());

describe("inviting a colleague", () => {
  it("exchanges both keys, and the relay never sees a name, a key or the link key", async () => {
    const { row, token, fragment } = await invite();
    expect(await collectReply(row)).toEqual({ colleagueId: row.id, status: "waiting" });

    const received = await readInvite(token, fragment);
    expect(received.from).toEqual(ada);
    const adaForBo = await acceptInvite({ invite: received, own: bo, name: "Ada" });
    expect(adaForBo).toMatchObject({ display_name: "Ada", public_key: ada.key, own_key: bo.key, verified: false });
    await delete_colleague({ id: adaForBo.id });

    expect(await collectReply(row)).toMatchObject({ status: "accepted", theirName: "Dr. Bo Example" });
    expect(list_colleagues()).toEqual([
      expect.objectContaining({ id: row.id, display_name: "Bo from clinic", public_key: bo.key, invite: null }),
    ]);
    expect(stored.size).toBe(0);

    const secrets = [ada.key, ada.name, bo.key, bo.name, "Bo from clinic", openInviteOf(row)!.linkKey];
    for (const secret of secrets) expect(sent.join()).not.toContain(secret);
  });

  it("can be accepted only once", async () => {
    const { token, fragment } = await invite();
    const received = await readInvite(token, fragment);
    await acceptInvite({ invite: received, own: bo, name: "Ada" });
    const stranger = { key: (await generateEd25519Keypair()).publicKey, name: "Stranger" };
    await expect(acceptInvite({ invite: received, own: stranger, name: "Ada" })).rejects.toThrow(/already accepted/);
  });

  it("gives the reply only to the person who sent the invite", async () => {
    const { row, token, fragment } = await invite();
    await acceptInvite({ invite: await readInvite(token, fragment), own: bo, name: "Ada" });
    const guessed = { ...openInviteOf(row)!, revokeToken: "x".repeat(22) };
    await expect(collectReply({ ...row, invite: JSON.stringify(guessed) })).rejects.toThrow();
  });

  it("refuses an invite sent back as its own reply, and junk", async () => {
    const { row, token } = await invite();
    const own = JSON.parse(stored.get(token)!).ciphertext;
    for (const reply of [own, "junk"]) {
      stored.set(`reply:${token}`, reply);
      expect(await collectReply(row)).toMatchObject({ status: "unreadable" });
    }
    expect(list_colleagues()[0]!.public_key).toBeNull();
  });

  it("does not let people accept their own invite, or save anyone while offline", async () => {
    const { token, fragment } = await invite();
    const received = await readInvite(token, fragment);
    await expect(acceptInvite({ invite: received, own: ada, name: "Me" })).rejects.toThrow(/your own invite/);
    online = false;
    await expect(acceptInvite({ invite: received, own: bo, name: "Ada" })).rejects.toThrow(/could not be reached/);
    expect(list_colleagues()).toHaveLength(1);
  });

  it("cancels an open invite when it is removed, and keeps it when that fails", async () => {
    const { row, token, fragment } = await invite();
    online = false;
    await expect(removeColleague(row)).rejects.toThrow(/could not be reached/);
    expect(list_colleagues()).toHaveLength(1);

    online = true;
    await removeColleague(row);
    expect(list_colleagues()).toEqual([]);
    await expect(readInvite(token, fragment)).rejects.toThrow(/expired, was cancelled/);
    expect(await collectReply(row)).toMatchObject({ status: "expired" });
  });

  it("keeps the checked mark when a known colleague is connected again with the same keys", async () => {
    const known = await save_colleague({
      input: { display_name: "Bo", public_key: bo.key, own_key: ada.key, verified: true, invite: null },
    });
    const { row, token, fragment } = await invite();
    const temporary = { ...known, public_key: null };
    await acceptInvite({ invite: await readInvite(token, fragment), own: bo, name: "Ada" });
    await collectReply(row);
    const bos = list_colleagues().filter((c) => c.public_key === bo.key);
    expect(bos).toEqual([expect.objectContaining({ id: temporary.id, verified: true })]);
  });
});

describe("the check code", () => {
  it("is the same on both sides, has 24 digits, and changes with either key", async () => {
    const code = await colleagueCheckCode(ada.key, bo.key);
    expect(code).toMatch(/^(\d{4} ){5}\d{4}$/);
    expect(await colleagueCheckCode(bo.key, ada.key)).toBe(code);
    const other = (await generateEd25519Keypair()).publicKey;
    expect(await colleagueCheckCode(ada.key, other)).not.toBe(code);
  });
});

describe("reading a pasted invite link", () => {
  const token = "AbCdEfGhIjKlMnOpQrStUv";
  const linkKey = "k".repeat(43);

  it("accepts only an invite link with its key, and is never mixed up with a share link", () => {
    const url = inviteUrl("https://app.example", { token, linkKey });
    expect(parseInviteLink(`  ${url}\n`)).toEqual({ token, fragment: `key=${linkKey}` });
    expect(parseShareLink(url)).toBeNull();
    expect(parseInviteLink(url.replace("/invite/", "/share/"))).toBeNull();
    expect(parseInviteLink(url.split("#")[0]!)).toBeNull();
    expect(parseInviteLink(url.replace("https:", "javascript:"))).toBeNull();
  });
});
