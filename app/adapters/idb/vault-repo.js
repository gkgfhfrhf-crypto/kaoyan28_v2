/* Compatibility adapter for legacy kaoyan28_v2_vault (v1, untouched version/stores). */
import { idbDelete, idbGet, idbGetAll, idbPut, openIdb } from "./idb-core.js";

export const LEGACY_VAULT_DB = "kaoyan28_v2_vault";
export const LEGACY_VAULT_VERSION = 1;

function openVault() {
  return openIdb(LEGACY_VAULT_DB, LEGACY_VAULT_VERSION, db => {
    if (!db.objectStoreNames.contains("practice_files")) db.createObjectStore("practice_files", { keyPath: "id" });
    if (!db.objectStoreNames.contains("pdf_notes")) db.createObjectStore("pdf_notes", { keyPath: "key" });
  });
}

export function createVaultRepo() {
  const withDb = async fn => {
    const db = await openVault();
    try { return await fn(db); } finally { db.close(); }
  };
  return {
    getPractice: id => withDb(db => idbGet(db, "practice_files", id)),
    listPractice: () => withDb(db => idbGetAll(db, "practice_files")),
    putPractice: rec => withDb(db => idbPut(db, "practice_files", rec)),
    deletePractice: id => withDb(db => idbDelete(db, "practice_files", id)),
    getPdfNote: key => withDb(db => idbGet(db, "pdf_notes", key)),
    listPdfNotes: () => withDb(db => idbGetAll(db, "pdf_notes")),
    putPdfNote: rec => withDb(db => idbPut(db, "pdf_notes", rec)),
    deletePdfNote: key => withDb(db => idbDelete(db, "pdf_notes", key))
  };
}
