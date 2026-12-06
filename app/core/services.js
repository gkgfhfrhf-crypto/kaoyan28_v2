/* Unified service composition root for browser runtime (zero circular dependencies). */
import { createLsAdapter } from "../adapters/ls/ls-store.js";
import { createGradingRepo } from "../adapters/idb/grading-db.js";
import { createImageRepo } from "../adapters/idb/image-db.js";
import { createLlmAdapter } from "../adapters/net/llm.js";
import { createSettingsService } from "../services/settings-service.js";
import { createScoreService } from "../services/score-service.js";
import { createArchiveService } from "../services/archive-service.js";
import { createSyncService } from "../services/sync-service.js";
import { createGradingService } from "../services/grading-service.js";
import { createAttemptService } from "../services/attempt-service.js";
import { createRubricService } from "../services/rubric-service.js";
import { buildCatalog } from "../domain/paper/catalog.js";

export const lsAdapter = createLsAdapter();
export const gradingRepo = createGradingRepo();
export const imageRepo = createImageRepo();
export const llmAdapter = createLlmAdapter();

export const settingsService = createSettingsService({ ls: lsAdapter });
export const scoreService = createScoreService({ repo: gradingRepo });
export const archiveService = createArchiveService({ repo: gradingRepo });
export const syncService = createSyncService({ repo: gradingRepo });
export const rubricService = createRubricService({ repo: gradingRepo });
export const gradingService = createGradingService({ repo: gradingRepo, scoreService, imageRepo });
export const attemptService = createAttemptService({ repo: gradingRepo });

export function buildRuntimeCatalog(practiceItems = []) {
  return buildCatalog({
    vaultMeta: (typeof window !== "undefined" && window.__EXAM_VAULT_META__) || {},
    extExams: (typeof window !== "undefined" && window.__EXT_EXAMS__) || [],
    practiceItems
  });
}
