import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { generateEd25519Keypair } from "@workspace/crypto";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import { create_profile } from "../../../../lib/browser-backend/src/commands/profileCommands";
import { decode_shared_pedigree } from "../../../../lib/browser-backend/src/commands/sharing/decode-shared";
import { import_shared } from "../../../../lib/browser-backend/src/commands/sharing/import-shared";
import { deleteProfilePrivateKey, listProfilePrivateKeys, setRawProfileKeyForTesting, storeProfilePrivateKey } from "../../../../lib/browser-backend/src/crypto-store/profile-keys";

/** Links made by the browser build (see offline-share-fixture.test.ts). */
const FIXTURE = JSON.parse(
  readFileSync(resolve(__dirname, "fixtures/offline-share-links.json"), "utf8"),
) as {
  symmetric: { fragment: string };
  sealed: { fragment: string };
};

const SHARE_CODE = "Zq9Zq9Zr";
const SHARE_KEY_READ_PREFIX = "Could not read your profile keys to open this share: ";

/** Overwrites a profile's stored key with a value the key store cannot read. */
function damageKeyOf(profileId: string): Promise<void> {
  return setRawProfileKeyForTesting(profileId, { unexpected: true });
}

describe("profile key reads during share import", () => {
  let damagedProfileId: string;

  beforeAll(async () => {
    await initDb();
    const damaged = create_profile({ display_name: "Dr. Damaged", role_label: "Geneticist" });
    damagedProfileId = String(damaged.id);
    const unrelated = await generateEd25519Keypair();
    await storeProfilePrivateKey("unrelated-profile", unrelated.privateKey);
    await damageKeyOf(damagedProfileId);

  });

  it("lists the readable keys and reports the damaged profile by id", async () => {
    const { keys, unreadableProfileIds } = await listProfilePrivateKeys();

    expect(keys.map((k) => k.profileId)).toContain("unrelated-profile");
    expect(unreadableProfileIds).toEqual([damagedProfileId]);
  });

  it("names the damaged profile when a recipient share cannot be opened", async () => {
    const view = await decode_shared_pedigree({
      share_token: SHARE_CODE,
      fallback_token: FIXTURE.sealed.fragment,
    });

    expect(view.encrypted).toBe(true);
    expect(view.decryptError).toBe(
      "Could not decrypt this share: the key is wrong or missing. Could not read the private key of Dr. Damaged. This share may be for that profile.",
    );
  });

  it("opens a symmetric share without reading any profile key", async () => {
    const view = await decode_shared_pedigree({
      share_token: "Zq9Zq9Zs",
      fallback_token: FIXTURE.symmetric.fragment,
    });

    expect(view.encrypted).toBe(false);
    expect(view.decryptError).toBeUndefined();
  });

  it("wraps a key-store read failure with share wording when no profile key can be read", async () => {
    await deleteProfilePrivateKey("unrelated-profile");

    await expect(
      import_shared({ share_token: SHARE_CODE, fallback_token: FIXTURE.sealed.fragment }),
    ).rejects.toThrow(new RegExp(`^${SHARE_KEY_READ_PREFIX}`));

    const view = await decode_shared_pedigree({
      share_token: SHARE_CODE,
      fallback_token: FIXTURE.sealed.fragment,
    });
    expect(view.decryptError?.startsWith(SHARE_KEY_READ_PREFIX)).toBe(true);
  });
});
