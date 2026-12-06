/* Sync service for independent kaoyan28_grading.json (preserves legacy kaoyan28_sync.json). */
import { mergeEntityMaps, sanitizeGradingSyncPayload } from "../domain/sync/merge.js";

export const GRADING_SYNC_FILENAME = "kaoyan28_grading.json";

export function createSyncService({ repo = null } = {}) {
  return {
    filename: GRADING_SYNC_FILENAME,

    buildPayload({ scores = [], sessions = [], rubrics = [], tombstones = [] } = {}) {
      return sanitizeGradingSyncPayload({
        schema: "kaoyan28.grading.sync.v1",
        exportedAt: new Date().toISOString(),
        scores,
        sessions,
        rubrics,
        tombstones
      });
    },

    async mergeAndStoreConflicts({ local = {}, remote = {}, tombstones = {} }) {
      const res = mergeEntityMaps({ local, remote, tombstones });
      if (repo && res.conflicts.length) {
        for (const c of res.conflicts) {
          await repo.put("conflicts", {
            conflictId: `conf_${c.id}_${Date.now().toString(36)}`,
            entity: "grading",
            createdAt: new Date().toISOString(),
            ...c
          });
        }
      }
      return res;
    }
  };
}
