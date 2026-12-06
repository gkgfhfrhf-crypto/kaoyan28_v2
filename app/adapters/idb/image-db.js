/* IndexedDB adapter for kaoyan28_paper_images_v1 (6 stores per KA28-UNIFY-FINAL-001 §4.3). */
import { ensureStore, idbDelete, idbGet, idbGetAll, idbPut, openIdb } from "./idb-core.js";

export const IMAGE_DB_NAME = "kaoyan28_paper_images_v1";
export const IMAGE_DB_VERSION = 1;

const SCHEMA = [
  ["originals", "imageId", ["sessionId", "hash"]],
  ["derived", "imageId", ["originalId"]],
  ["thumbs", "imageId", ["originalId"]],
  ["ocr", "ocrId", ["imageId", "sessionId"]],
  ["upload_jobs", "jobId", ["sessionId", "status"]],
  ["gc_queue", "id", ["status", "createdAt"]]
];

export function openImageDb(dbName = IMAGE_DB_NAME) {
  return openIdb(dbName, IMAGE_DB_VERSION, db => {
    for (const [storeName, keyPath, indexes] of SCHEMA) {
      ensureStore(db, storeName, { keyPath }, indexes.map(name => ({ name, keyPath: name })));
    }
  });
}

export function createImageRepo(dbName = IMAGE_DB_NAME) {
  const withDb = async fn => {
    const db = await openImageDb(dbName);
    try {
      return await fn(db);
    } finally {
      db.close();
    }
  };
  return {
    get: (store, key) => withDb(db => idbGet(db, store, key)),
    getAll: store => withDb(db => idbGetAll(db, store)),
    put: (store, val) => withDb(db => idbPut(db, store, val)),
    delete: (store, key) => withDb(db => idbDelete(db, store, key))
  };
}
