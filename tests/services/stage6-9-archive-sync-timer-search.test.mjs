import test from "node:test";
import assert from "node:assert/strict";
import { buildArchiveDirPath, DELETE_SCOPE, validateImportEntries } from "../../app/domain/archive/manifest.js";
import { createArchiveService } from "../../app/services/archive-service.js";
import { mergeEntityMaps, sanitizeGradingSyncPayload } from "../../app/domain/sync/merge.js";
import { createSyncService, GRADING_SYNC_FILENAME } from "../../app/services/sync-service.js";
import { createTimerState, pauseTimer, startTimer, tickTimer, TIMER_MODE } from "../../app/domain/timer/engine.js";
import { createSearchService } from "../../app/services/search-service.js";

function createMemRepo() {
  const m = new Map();
  const gm = n => { if (!m.has(n)) m.set(n, new Map()); return m.get(n); };
  const k = (s, v) => v.archiveId || v.conflictId || v.id;
  return {
    async get(s, id) { return gm(s).get(id) ?? null; },
    async getAll(s) { return [...gm(s).values()]; },
    async put(s, v) { gm(s).set(k(s, v), structuredClone(v)); return true; },
    async delete(s, id) { gm(s).delete(id); return true; }
  };
}

test("Stage 6: archive manifest path, ZIP traversal guard, trash/restore, and verified cache release", async () => {
  assert.equal(buildArchiveDirPath({ sub: "signal", paperType: "mock", title: "844模拟01", attemptNo: 2 }), "signal/mock/844模拟01/attempt-2");
  const badZip = validateImportEntries([
    { path: "../evil.json", size: 10 },
    { path: "a\\..\\evil.json", size: 10 },
    { path: "link.json", size: 10, isSymlink: true },
    { path: "a.exe", size: 10 },
    { path: "ok.json", size: 10, expectedSha256: "aaa", actualSha256: "bbb" }
  ]);
  assert.equal(badZip.ok, false);
  assert.equal(badZip.errors.length, 5);

  const svc = createArchiveService({ repo: createMemRepo() });
  await svc.archive({ archiveId: "ar_1", paperId: "p1", attemptId: "a1", sub: "math", paperType: "mock", title: "m1", files: [{ path: "report.json", size: 10, sha256: "h1" }] });
  assert.equal(await svc.canReleaseBrowserCache("ar_1"), false); // unverified cannot release cache!
  await svc.archive({ archiveId: "ar_2", paperId: "p1", attemptId: "a1", sub: "math", paperType: "mock", title: "m1", files: [{ path: "report.json", size: 10, sha256: "h2" }] });
  assert.equal((await svc.verifyArchive("ar_2", { "report.json": "wrong" })).ok, false);
  assert.equal(await svc.canReleaseBrowserCache("ar_2"), false);
  assert.equal((await svc.verifyArchive("ar_2", { "report.json": "h2" })).ok, true);
  assert.equal(await svc.canReleaseBrowserCache("ar_2"), true);

  await svc.trash("ar_2");
  assert.equal((await svc.list()).length, 1);
  await svc.restore("ar_2");
  assert.equal((await svc.list()).length, 2);
  await assert.rejects(() => svc.purge("ar_2", { confirm: false }));
  await assert.rejects(() => svc.purge("ar_2", { confirm: true, scope: DELETE_SCOPE.LOCAL_ARCHIVE }));
});

test("Stage 7: sync sanitizer strips secrets/images and merge preserves tombstones, drafts, and conflicts", async () => {
  const syncSvc = createSyncService({ repo: createMemRepo() });
  assert.equal(syncSvc.filename, GRADING_SYNC_FILENAME);
  const clean = syncSvc.buildPayload({
    scores: [{ scoreId: "s1", apiKey: "sk-secret", dataUrl: "data:image/png;base64,xxx", score: 90 }]
  });
  assert.equal("apiKey" in clean.scores[0], false);
  assert.equal("dataUrl" in clean.scores[0], false);
  assert.equal(clean.scores[0].score, 90);

  const m = mergeEntityMaps({
    local: {
      a: { id: "a", confirmed: true, revision: 2, contentHash: "h1" },
      b: { id: "b", confirmed: true, revision: 2, contentHash: "h1" },
      c: { id: "c", confirmed: true, revision: 1, contentHash: "h1" }
    },
    remote: {
      a: { id: "a", confirmed: false, revision: 3, contentHash: "h2" },
      b: { id: "b", confirmed: true, revision: 2, contentHash: "h2" }
    },
    tombstones: { c: { id: "c", revision: 2 } }
  });
  assert.equal(m.preservedDrafts.length, 1); // confirmed + draft coexist
  assert.equal(m.conflicts.length, 1); // same-revision divergent preserved
  assert.equal("c" in m.merged, false); // tombstone prevents resurrection
});

test("Stage 8 & 9: 3-mode timer state machine and gated search zero-leakage", () => {
  const t0 = createTimerState({ id: "t1", mode: TIMER_MODE.EXAM, totalSec: 100, nowMs: 1000 });
  const t1 = startTimer(t0, 1000);
  const t2 = tickTimer(t1, 11000);
  assert.equal(t2.remainingSec, 90);
  const t3 = pauseTimer(t2, 11000);
  assert.equal(t3.running, false);

  const search = createSearchService({
    catalog: [{ paperId: "p1", displayTitle: "844模拟卷", sub: "signal", answerPreview: ["SECRET_FORMULA"] }],
    getGateCtx: () => ({ submitted: true, confirmedScore: false }) // locked!
  });
  assert.equal(search.search("SECRET_FORMULA", { includeAnswers: true }).length, 0);
  assert.equal(search.search("844模拟卷").length, 1);
});
