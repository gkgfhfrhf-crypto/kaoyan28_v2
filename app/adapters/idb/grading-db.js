/* IndexedDB adapter for kaoyan28_grading_v1 (17 stores per KA28-UNIFY-FINAL-001 §4.3). */
import { ensureStore, idbDelete, idbGet, idbGetAll, idbPut, openIdb, runMigrations } from "./idb-core.js";

export const GRADING_DB_NAME = "kaoyan28_grading_v1";
export const GRADING_DB_VERSION = 1;

const SCHEMA = [
  ["attempts", "attemptId", ["paperId"]],
  ["sessions", "sessionId", ["attemptId", "paperId", "status"]],
  ["runs", "runId", ["sessionId", "paperId", "status"]],
  ["rubrics", "rubricId", ["paperId", "version"]],
  ["scores", "scoreId", ["paperId", "type", "confirmed"]],
  ["answer_sources", "sourceId", ["paperId", "kind", "version"]],
  ["answer_items", "answerItemId", ["sourceId", "paperId"]],
  ["answer_cache", "cacheKey", ["paperId", "expiresAt"]],
  ["wrong_questions", "id", ["paperId", "sub"]],
  ["conflicts", "conflictId", ["entity", "createdAt"]],
  ["tombstones", "id", ["entity", "deletedAt"]],
  ["api_calls", "id", ["runId", "modelId"]],
  ["jobs", "jobId", ["sessionId", "status"]],
  ["archive_index", "archiveId", ["paperId", "attemptId"]],
  ["local_meta", "key", []],
  ["sync_meta", "key", []],
  ["migrations", "id", []]
];

export function openGradingDb(dbName = GRADING_DB_NAME) {
  return openIdb(dbName, GRADING_DB_VERSION, db => {
    for (const [storeName, keyPath, indexes] of SCHEMA) {
      ensureStore(db, storeName, { keyPath }, indexes.map(name => ({ name, keyPath: name })));
    }
  });
}

export function createGradingRepo(dbName = GRADING_DB_NAME) {
  const withDb = async fn => {
    const db = await openGradingDb(dbName);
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
    delete: (store, key) => withDb(db => idbDelete(db, store, key)),
    putBatch: (scoreRecords, migrationRecord) => withDb(db => new Promise((resolve, reject) => {
      const tx = db.transaction(["scores", "migrations"], "readwrite");
      const sStore = tx.objectStore("scores");
      const mStore = tx.objectStore("migrations");
      for (const rec of scoreRecords) sStore.put(rec);
      if (migrationRecord) mStore.put(migrationRecord);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error("Atomic batch migration failed"));
      tx.onabort = () => reject(tx.error || new Error("Atomic batch migration aborted"));
    })),
    runMigrations: list => withDb(db => runMigrations(db, list))
  };
}
