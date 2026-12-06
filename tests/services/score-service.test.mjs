import test from "node:test";
import assert from "node:assert/strict";
import { SCORE_TYPE } from "../../app/domain/score/model.js";
import { series, summary } from "../../app/domain/score/aggregate.js";
import { createScoreService } from "../../app/services/score-service.js";
import { AI_CFG_KEY, ARCHIVE_CFG_KEY, createSettingsService, isSyncable, SYNC_CFG_KEY } from "../../app/services/settings-service.js";
import { createLsAdapter } from "../../app/adapters/ls/ls-store.js";

function createMemoryRepo({ withBatch = true, failBatchAt = -1 } = {}) {
  const stores = new Map();
  const getMap = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name);
  };
  const keyOf = (store, val) => val.scoreId || val.id || val.key;
  const repo = {
    async get(store, key) { return getMap(store).get(key) ?? null; },
    async getAll(store) { return [...getMap(store).values()]; },
    async put(store, val) { getMap(store).set(keyOf(store, val), structuredClone(val)); return true; },
    async delete(store, key) { getMap(store).delete(key); return true; }
  };
  if (withBatch) {
    repo.putBatch = async (scoreRecords, migrationRecord) => {
      const sBackup = new Map(getMap("scores"));
      const mBackup = new Map(getMap("migrations"));
      try {
        scoreRecords.forEach((rec, i) => {
          if (failBatchAt >= 0 && i === failBatchAt) throw new Error("Simulated mid-tx failure");
          getMap("scores").set(rec.scoreId, structuredClone(rec));
        });
        if (migrationRecord) getMap("migrations").set(migrationRecord.id, structuredClone(migrationRecord));
        return true;
      } catch (err) {
        stores.set("scores", sBackup);
        stores.set("migrations", mBackup);
        throw err;
      }
    };
  }
  return repo;
}

test("score-service supports all 6 score types and toFormal validation", async () => {
  const svc = createScoreService({ repo: createMemoryRepo() });
  const types = Object.values(SCORE_TYPE);
  assert.equal(types.length, 6);

  const draft = await svc.record({
    scoreId: "sc_1", type: SCORE_TYPE.UNCONFIRMED, paperId: "2026-12-25__math",
    sub: "math", title: "数二模拟", score: 112, maxScore: 150, confirmed: false
  });
  await assert.rejects(() => svc.toFormal("sc_1", { examKey: "", confirmed: true }));
  await assert.rejects(() => svc.toFormal("sc_1", { examKey: "2026-12-25__math" })); // missing explicit confirmed: true
  await assert.rejects(() => svc.toFormal("sc_1", { examKey: "2026-12-25__math", confirmed: false }));

  const formal = await svc.toFormal(draft.scoreId, { examKey: "2026-12-25__math", confirmed: true });
  assert.equal(formal.type, SCORE_TYPE.FORMAL_EXAM);
  assert.equal(formal.confirmed, true);
  assert.equal(formal.revision, 2);
});

test("score-service migrateLegacyState is idempotent and preserves legacyUnlocked without mutating input", async () => {
  const repo = createMemoryRepo();
  const svc = createScoreService({ repo });
  const legacyState = {
    exams: {
      "exam::2026-12-25__math": {
        math: { examKey: "2026-12-25__math", score: 120, maxScore: 150, hasSheet: true, aiReport: "legacy" }
      }
    },
    scores: {
      "timer_1": { subject: "signal", title: "844专项", score: 85, maxScore: 100, date: "2026-12-06" }
    }
  };
  const snapshotBefore = JSON.stringify(legacyState);

  const r1 = await svc.migrateLegacyState(legacyState);
  assert.equal(r1.skipped, false);
  assert.equal(r1.migrated, 2);
  assert.equal(JSON.stringify(legacyState), snapshotBefore);

  const r2 = await svc.migrateLegacyState(legacyState);
  assert.equal(r2.skipped, true);
  assert.equal(r2.migrated, 0);

  const all = await svc.list();
  assert.equal(all.length, 2);
  const mathRec = all.find(x => x.sub === "math");
  assert.equal(mathRec.legacyUnlocked, true);
  assert.equal(mathRec.legacy, true);

  const st = summary(all);
  assert.equal(st.count, 2);
  assert.equal(series(all).length, 2);
});

test("migrateLegacyState rejects when putBatch is missing and rolls back completely on mid-tx failure", async () => {
  const legacy = {
    scores: {
      a: { subject: "math", title: "t1", score: 90, maxScore: 150 },
      b: { subject: "signal", title: "t2", score: 110, maxScore: 150 }
    }
  };

  // Missing putBatch -> safely rejected, 0 written
  const noBatchRepo = createMemoryRepo({ withBatch: false });
  const svcNoBatch = createScoreService({ repo: noBatchRepo });
  await assert.rejects(() => svcNoBatch.migrateLegacyState(legacy), /ATOMIC_BATCH_REQUIRED/);
  assert.equal((await svcNoBatch.list()).length, 0);

  // Mid-transaction failure -> full rollback (0 scores, 0 migration marker)
  const failRepo = createMemoryRepo({ withBatch: true, failBatchAt: 1 });
  const svcFail = createScoreService({ repo: failRepo });
  await assert.rejects(() => svcFail.migrateLegacyState(legacy), /Simulated mid-tx failure/);
  assert.equal((await svcFail.list()).length, 0);
  assert.equal(await failRepo.get("migrations", "mig_scores_legacy_v1"), null);
});

test("settings-service field-level patchAI preserves existing fields and isolates secrets from sync", () => {
  const ls = createLsAdapter();
  const settings = createSettingsService({ ls });
  settings.patchAI({ apiUrl: "https://example.com/v1", apiKey: "sk-test", model: "qwen-vl", extraFlag: true });
  settings.patchAI({ model: "qwen-vl-max" });
  const ai = settings.getAI();
  assert.equal(ai.apiUrl, "https://example.com/v1");
  assert.equal(ai.apiKey, "sk-test");
  assert.equal(ai.model, "qwen-vl-max");
  assert.equal(ai.extraFlag, true);

  assert.equal(isSyncable(AI_CFG_KEY), false);
  assert.equal(isSyncable(SYNC_CFG_KEY), false);
  assert.equal(isSyncable("custom_apiKey"), false);
  assert.equal(isSyncable(ARCHIVE_CFG_KEY, { softLimitMB: 500 }), true);
  assert.equal(isSyncable(ARCHIVE_CFG_KEY, { nested: { api_key: "sk-1234567890" } }), false);
  assert.equal(isSyncable(ARCHIVE_CFG_KEY, { dir: { queryPermission() {} } }), false);

  const arch = settings.patchArchiveConfig({ softLimitMB: 800, dirHandle: { fake: 1 }, tokenVal: "ghp_1234567890ab" });
  assert.equal(arch.softLimitMB, 800);
  assert.equal("dirHandle" in arch, false);
  assert.equal("tokenVal" in arch, false);
});
