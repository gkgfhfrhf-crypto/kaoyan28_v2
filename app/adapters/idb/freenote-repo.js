/* Compatibility adapter for legacy kaoyan28_freenote_db_v97 (v1, untouched version/stores). */
import { idbDelete, idbGet, idbGetAll, idbPut, openIdb } from "./idb-core.js";

export const LEGACY_FREENOTE_DB = "kaoyan28_freenote_db_v97";
export const LEGACY_FREENOTE_VERSION = 1;

function openFreenote() {
  return openIdb(LEGACY_FREENOTE_DB, LEGACY_FREENOTE_VERSION, db => {
    if (!db.objectStoreNames.contains("notebooks")) db.createObjectStore("notebooks", { keyPath: "id" });
  });
}

export function createFreenoteRepo() {
  const withDb = async fn => {
    const db = await openFreenote();
    try { return await fn(db); } finally { db.close(); }
  };
  return {
    getBook: id => withDb(db => idbGet(db, "notebooks", id)),
    listBooks: () => withDb(db => idbGetAll(db, "notebooks")),
    putBook: rec => withDb(db => idbPut(db, "notebooks", rec)),
    deleteBook: id => withDb(db => idbDelete(db, "notebooks", id))
  };
}
