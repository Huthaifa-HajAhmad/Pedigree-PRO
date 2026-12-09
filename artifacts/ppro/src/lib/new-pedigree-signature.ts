import { signCanvasHash } from "@workspace/api-client-react";
import { computeHash } from "@workspace/crypto";

/**
 * Builds the signed, empty starting canvas for a new pedigree.
 *
 * The backend signs the canvas hash with the active profile's key, so the key
 * itself never reaches this code. It throws if the key cannot be read or used, so
 * the caller must catch that and tell the user.
 */
export async function buildNewPedigreeSignature(activeProfile: { id: string; public_key: string } | null) {
  const canvasData = JSON.stringify({ nodes: [], edges: [] });
  const canvasHash = computeHash(canvasData);
  const signed = activeProfile ? await signCanvasHash(activeProfile.id, canvasHash) : null;
  return {
    canvas_data: canvasData,
    canvas_hash: canvasHash,
    creator_key: signed?.publicKey ?? activeProfile?.public_key ?? "",
    creator_signature: signed?.signature ?? null,
  };
}
