/* Archive service: verified local archiving, recycle bin, restore, explicit purge, and 4-scope delete separation. */
import { buildArchiveDirPath, buildManifest, DELETE_SCOPE } from "../domain/archive/manifest.js";

export function createArchiveService({ repo } = {}) {
  if (!repo) throw new Error("archive-service requires a repo");

  return {
    async archive({ archiveId, paperId, attemptId, sub, paperType, title, attemptNo = 1, files = [] }) {
      const dirPath = buildArchiveDirPath({ sub, paperType, title, attemptNo });
      const manifest = buildManifest({ archiveId, paperId, attemptId, files });
      const record = {
        archiveId,
        paperId,
        attemptId,
        dirPath,
        manifest,
        // Never trust caller-supplied verified flag; must pass verifyArchive() SHA-256 check
        status: "archived",
        verified: false,
        trashed: false,
        createdAt: new Date().toISOString()
      };
      await repo.put("archive_index", record);
      return record;
    },

    async verifyArchive(archiveId, actualHashes = {}) {
      const rec = await repo.get("archive_index", archiveId);
      if (!rec || !rec.manifest?.files?.length) return { ok: false, reason: "empty_or_missing_manifest" };
      for (const f of rec.manifest.files) {
        if (!f.sha256 || actualHashes[f.path] !== f.sha256) {
          return { ok: false, reason: `hash_mismatch:${f.path}` };
        }
      }
      rec.verified = true;
      rec.status = "verified";
      rec.verifiedAt = new Date().toISOString();
      await repo.put("archive_index", rec);
      return { ok: true, archiveId };
    },

    async trash(archiveId) {
      const rec = await repo.get("archive_index", archiveId);
      if (!rec) return null;
      rec.trashed = true;
      rec.trashedAt = new Date().toISOString();
      await repo.put("archive_index", rec);
      return rec;
    },

    async restore(archiveId) {
      const rec = await repo.get("archive_index", archiveId);
      if (!rec) return null;
      rec.trashed = false;
      delete rec.trashedAt;
      await repo.put("archive_index", rec);
      return rec;
    },

    async purge(archiveId, { confirm = false, scope = DELETE_SCOPE.REPORT_ONLY } = {}) {
      if (confirm !== true) throw new Error("Explicit confirm: true is required to purge");
      if (scope === DELETE_SCOPE.LOCAL_ARCHIVE) {
        throw new Error("Local folder archive files are never auto-deleted by web purge");
      }
      await repo.delete("archive_index", archiveId);
      return { ok: true, archiveId, scope };
    },

    async canReleaseBrowserCache(archiveId) {
      const rec = await repo.get("archive_index", archiveId);
      return Boolean(rec && rec.verified === true && !rec.trashed);
    },

    async list({ includeTrashed = false } = {}) {
      const all = await repo.getAll("archive_index");
      return includeTrashed ? all : all.filter(r => !r.trashed);
    }
  };
}
