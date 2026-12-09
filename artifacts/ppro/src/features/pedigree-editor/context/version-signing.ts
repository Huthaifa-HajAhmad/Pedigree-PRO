import { signCanvasHash } from "@workspace/api-client-react";
import type { EditorData } from "./use-editor-data";

/**
 * Signs a version with the first profile, if there is one. Returns the key and signature
 * to store with it. Without a profile the signature is null and the key is empty.
 */
export async function signVersionFields(profiles: EditorData["profiles"], canvasHash: string) {
  const activeProfile = profiles && profiles.length > 0 ? profiles[0] : null;
  const signed = activeProfile ? await signCanvasHash(activeProfile.id, canvasHash) : null;
  return {
    saverKey: signed?.publicKey ?? activeProfile?.public_key ?? "",
    saverSignature: signed?.signature ?? null,
  };
}
