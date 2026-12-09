import { describe, it, expect, beforeAll } from "vitest";
import { initDb } from "../../../../lib/browser-backend/src/db/init";
import {
  create_profile,
  delete_profile,
} from "../../../../lib/browser-backend/src/commands/profileCommands";
import { getProfilePrivateKey, storeProfilePrivateKey } from "../../../../lib/browser-backend/src/crypto-store/profile-keys";

describe("deleting a profile removes its private key from IndexedDB", () => {
  beforeAll(async () => {
    await initDb();
  });

  it("leaves no private key behind after delete_profile", async () => {
    const profile = create_profile({ display_name: "Key Lifecycle", role_label: "Tester" });
    await storeProfilePrivateKey(profile.id, "private-key-material");
    expect(await getProfilePrivateKey(profile.id)).toBe("private-key-material");

    await delete_profile({ profile_id: profile.id });

    expect(await getProfilePrivateKey(profile.id)).toBeUndefined();
  });
});
