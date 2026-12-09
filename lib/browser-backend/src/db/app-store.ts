/**
 * IndexedDB stores for the app's data.
 *
 * idb-keyval keeps each database connection open for good, and a database cannot be
 * deleted while a connection to it is open. These stores remember their connections, so
 * the erase can close them before it deletes the databases.
 */

import type { UseStore } from "idb-keyval";

/** Closes the connection of one store, if it is open. */
type CloseStore = () => Promise<void>;

const openStores = new Set<CloseStore>();

/** Creates a store with the same read and write API as idb-keyval's createStore. */
export function createAppStore(dbName: string, storeName: string): UseStore {
  let connection: Promise<IDBDatabase> | undefined;

  const open = (): Promise<IDBDatabase> => {
    if (connection) return connection;
    const request = indexedDB.open(dbName);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    connection.then(
      (db) => {
        // The browser can close a connection on its own, for example on Safari. Open it again next time.
        db.onclose = () => {
          connection = undefined;
        };
      },
      () => {
        connection = undefined;
      },
    );
    return connection;
  };

  const close: CloseStore = async () => {
    const pending = connection;
    connection = undefined;
    const db = await pending?.catch(() => undefined);
    db?.close();
  };
  openStores.add(close);

  return <T>(txMode: IDBTransactionMode, callback: (store: IDBObjectStore) => T | PromiseLike<T>) =>
    open().then((db) => callback(db.transaction(storeName, txMode).objectStore(storeName)));
}

/** Closes every open app store connection. Call this before deleting an app database. */
export async function closeAppStores(): Promise<void> {
  await Promise.all([...openStores].map((close) => close()));
}

/** Safety copies kept before a restore, a key rotation or an import. */
export const SAFETY_STORE = createAppStore("pedigree_pro", "safety_backups");
