/** Local profiles: list, create, switch, edit and delete, plus signing a canvas with a profile's key. */

import { apiCall, detectApiMode } from "../adapter";

export interface LocalProfile {
  id: string;
  display_name: string;
  role_label: string;
  public_key: string;
  private_key?: string;
  created_at: string;
  last_used_at: string;
}

export interface CreateProfileInput {
  display_name: string;
  role_label: string;
}

export function listProfiles(): Promise<LocalProfile[]> {
  return apiCall<LocalProfile[]>("list_profiles");
}

export async function createProfile(input: CreateProfileInput): Promise<LocalProfile> {
  const mode = detectApiMode();
  if (mode === "browser") {
    const { generateEd25519Keypair } = await import("@workspace/crypto");
    const { storeProfilePrivateKey, saveDb } = await import("@workspace/browser-backend");
    const { publicKey, privateKey } = await generateEd25519Keypair();
    const result = await apiCall<LocalProfile>("create_profile", {
      ...input,
      public_key: publicKey,
    } as unknown as Record<string, unknown>);
    // Store private key in IndexedDB for browser mode (no OS keychain)
    await storeProfilePrivateKey(result.id, privateKey);
    // Flush the encrypted database right away so an immediate reload after onboarding cannot drop the new profile.
    await saveDb();
    return result;
  }
  // Tauri mode: backend generates keypair, stores private key in OS Keychain, returns profile
  const result = await apiCall<LocalProfile>(
    "create_profile",
    { input } as unknown as Record<string, unknown>
  );
  return result;
}

export function switchProfile(profileId: string): Promise<LocalProfile> {
  return apiCall<LocalProfile>("switch_profile", { profile_id: profileId });
}

export function deleteProfile(profileId: string): Promise<void> {
  return apiCall<void>("delete_profile", { profile_id: profileId });
}

export function updateProfile(input: { id: string; display_name: string; role_label: string }): Promise<LocalProfile> {
  return apiCall<LocalProfile>("update_profile", input as unknown as Record<string, unknown>);
}

/**
 * Asks the backend to sign a canvas hash with a profile's key. The private key never
 * leaves the backend: the caller gets the signing public key and the signature.
 * Returns null when the profile has no key. A key that exists but cannot be read
 * throws, so callers never save an unsigned canvas as if it were signed.
 */
export async function signCanvasHash(
  profileId: string,
  canvasHash: string
): Promise<{ publicKey: string; signature: string } | null> {
  const signed = await apiCall<{ public_key: string; signature: string } | null>("sign_canvas_hash", {
    profile_id: profileId,
    canvas_hash: canvasHash,
  });
  return signed ? { publicKey: signed.public_key, signature: signed.signature } : null;
}
