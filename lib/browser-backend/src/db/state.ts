/** Shared state of the browser database: the open connection, its key and the unsaved-changes flags. */

import { createAppStore } from "./app-store";

/** IndexedDB store that holds the encrypted database blob and the device id. */
export const DB_STORE = createAppStore("pedigree-pro-db", "database");
/** Key under which the encrypted database blob is stored. */
export const DB_KEY = "sqlcipher-data";

/**
 * The live database. Modules read and update it here, so the connection, its key and
 * the save flags always change together.
 */
export const dbState = {
  /** The open sql.js database. Null until initDb has run. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  connection: null as any,
  /** The key that encrypts the stored database blob. */
  key: null as CryptoKey | null,
  /** True when the database has changes that are not saved yet. */
  dirty: false,
  /**
   * Monotonic counter bumped on every mutation. `saveDb` snapshots it before
   * serializing so it can tell whether the database changed while the export /
   * encrypt / write sequence was in flight.
   */
  revision: 0,
};
