/**
 * Pedigree PRO — Browser key rotation command.
 *
 * Desktop builds rotate the SQLCipher key in Rust (db/rotation.rs). This is the browser
 * equivalent, with the same name, so the Settings page calls one command in both builds.
 */

import { rotateDbKey } from "../key-rotation";
import { rewriteStoredDatabase } from "../db/key-rewrite";

/** Replaces the browser database key and re-encrypts everything stored under it. */
export async function rotate_key(): Promise<void> {
  await rotateDbKey(rewriteStoredDatabase);
}
