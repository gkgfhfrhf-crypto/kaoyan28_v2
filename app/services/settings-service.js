/* Unified settings service: field-level AI/sync config patching & strict local/syncable separation.
 * Fixes P1-1 (whole-object overwrite of kaoyan28_ai_cfg_v37) and enforces R-SE-03/04. */

export const AI_CFG_KEY = "kaoyan28_ai_cfg_v37";
export const SYNC_CFG_KEY = "kaoyan28_sync_cfg_v1";
export const ARCHIVE_CFG_KEY = "kaoyan28_archive_cfg";
export const GRADING_MODE_KEY = "kaoyan28_grading_mode";
export const DEVICE_ID_KEY = "kaoyan28_device_id";

const LOCAL_ONLY_KEYS = new Set([
  AI_CFG_KEY,
  SYNC_CFG_KEY,
  GRADING_MODE_KEY,
  DEVICE_ID_KEY
]);

const DEFAULT_ARCHIVE_CFG = Object.freeze({
  softLimitMB: 500,
  cacheRetentionDays: 7,
  preferDirectory: true
});

const SENSITIVE_KEY_RE = /apikey|api_key|token|secret|handle|password|credential/i;
const SENSITIVE_VAL_RE = /^(?:sk-[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9_]{10,}|Bearer\s+\S{8,})/;

function containsSensitiveValue(val, depth = 0) {
  if (val == null || depth > 6) return false;
  if (typeof val === "string") return SENSITIVE_VAL_RE.test(val.trim());
  if (typeof val === "object") {
    if (typeof val.queryPermission === "function" || typeof val.getDirectoryHandle === "function") return true;
    for (const [k, v] of Object.entries(val)) {
      if (SENSITIVE_KEY_RE.test(k) || containsSensitiveValue(v, depth + 1)) return true;
    }
  }
  return false;
}

export function isSyncable(key, value = undefined) {
  const k = String(key || "");
  if (!k || LOCAL_ONLY_KEYS.has(k) || SENSITIVE_KEY_RE.test(k)) return false;
  if (value !== undefined && containsSensitiveValue(value)) return false;
  return true;
}

export function createSettingsService({ ls }) {
  if (!ls) throw new Error("settings-service requires an ls adapter");

  return {
    getAI() {
      const cur = ls.get(AI_CFG_KEY, {});
      return cur && typeof cur === "object" ? { ...cur } : {};
    },

    patchAI(partial = {}) {
      return ls.patch(AI_CFG_KEY, partial);
    },

    getSync() {
      const cur = ls.get(SYNC_CFG_KEY, {});
      return cur && typeof cur === "object" ? { ...cur } : {};
    },

    patchSync(partial = {}) {
      return ls.patch(SYNC_CFG_KEY, partial);
    },

    getArchiveConfig() {
      const cur = ls.get(ARCHIVE_CFG_KEY, {});
      return { ...DEFAULT_ARCHIVE_CFG, ...(cur && typeof cur === "object" ? cur : {}) };
    },

    patchArchiveConfig(partial = {}) {
      const safe = {};
      for (const [k, v] of Object.entries(partial || {})) {
        if (!SENSITIVE_KEY_RE.test(k) && !containsSensitiveValue(v)) safe[k] = v;
      }
      return ls.patch(ARCHIVE_CFG_KEY, safe);
    },

    getGradingMode() {
      return ls.get(GRADING_MODE_KEY, "v2") || "v2";
    },

    setGradingMode(mode) {
      const m = mode === "legacy" ? "legacy" : "v2";
      return ls.set(GRADING_MODE_KEY, m);
    },

    isSyncable
  };
}
