/* Pure archive manifest, safe path builder, ZIP import safety validator, and 4-scope delete rules (zero DOM/IO). */

export const DELETE_SCOPE = Object.freeze({
  REPORT_ONLY: "report_only",
  FORMAL_SCORE: "formal_score",
  BROWSER_CACHE: "browser_cache",
  LOCAL_ARCHIVE: "local_archive"
});

const ALLOWED_EXT = /\.(?:json|png|jpe?g|webp|pdf|txt|md)$/i;
const MAX_IMPORT_FILE_BYTES = 50 * 1024 * 1024; // 50 MB per file guard

export function sanitizeSegment(seg) {
  return String(seg || "unknown").replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").replace(/\.+/g, ".").trim() || "unknown";
}

export function buildArchiveDirPath({ sub, paperType, title, attemptNo = 1 }) {
  return [
    sanitizeSegment(sub),
    sanitizeSegment(paperType),
    sanitizeSegment(title),
    `attempt-${Math.max(1, Number(attemptNo) || 1)}`
  ].join("/");
}

export function buildManifest({ archiveId, paperId, attemptId, files = [] }) {
  return {
    schema: "kaoyan28.archive.v1",
    archiveId,
    paperId,
    attemptId,
    createdAt: new Date().toISOString(),
    files: files.map(f => ({
      path: String(f.path),
      kind: String(f.kind || "artifact"),
      size: Number(f.size || 0),
      sha256: String(f.sha256 || "")
    }))
  };
}

export function validateImportEntries(entries = [], existingHashes = new Set()) {
  const errors = [];
  const duplicates = [];
  for (const e of entries || []) {
    if (e.isSymlink === true) {
      errors.push(`Symlink entry blocked: ${e.path || ""}`);
      continue;
    }
    const p = String(e.path || "");
    let decoded = p;
    for (let i = 0; i < 5; i++) {
      let next = decoded;
      try { next = decodeURIComponent(decoded); } catch (_) { next = decoded.replace(/%2e/gi, ".").replace(/%2f/gi, "/").replace(/%5c/gi, "\\"); }
      if (next === decoded) break;
      decoded = next;
    }
    if (!p || p.includes("%") || p.includes("\\") || decoded.includes("\\") || decoded.startsWith("/") || /^[a-zA-Z]:/.test(decoded) || decoded.split("/").includes("..")) {
      errors.push(`Path traversal blocked: ${p}`);
      continue;
    }
    if (!ALLOWED_EXT.test(p)) {
      errors.push(`Disallowed file type: ${p}`);
      continue;
    }
    if (Number(e.size || 0) > MAX_IMPORT_FILE_BYTES) {
      errors.push(`Oversized file (>50MB): ${p}`);
      continue;
    }
    if (e.expectedSha256 && e.actualSha256 && e.expectedSha256 !== e.actualSha256) {
      errors.push(`SHA-256 mismatch: ${p}`);
      continue;
    }
    if (e.actualSha256 && existingHashes.has(e.actualSha256)) {
      duplicates.push(p);
    }
  }
  return { ok: errors.length === 0, errors, duplicates };
}
