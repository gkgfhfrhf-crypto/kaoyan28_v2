import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { buildCatalog, CANONICAL_TYPE, getPaper, listCatalog } from "../../app/domain/paper/catalog.js";
import { assertCanView, GATE_REASON, gateStatus } from "../../app/domain/paper/answer-gate.js";
import { auditCoverage, matchItems } from "../../app/domain/answer/model.js";
import { createAnswerService } from "../../app/services/answer-service.js";
import { createRubricService } from "../../app/services/rubric-service.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");

function loadRealCatalogData() {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "assets/data/exam-vault-meta.js"), "utf8"), sandbox);
  const practiceItems = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/study/practice-index.json"), "utf8"));
  return buildCatalog({
    vaultMeta: sandbox.window.__EXAM_VAULT_META__,
    extExams: sandbox.window.__EXT_EXAMS__,
    practiceItems
  });
}

test("buildCatalog parses all 190 real items with 844 single-subject & all-subjects accuracy", () => {
  const catalog = loadRealCatalogData();
  assert.equal(catalog.length, 190);
  const sig = listCatalog(catalog, { sub: "signal" });
  assert.equal(sig.length, 73);
  assert.equal(listCatalog(sig, { canonicalType: CANONICAL_TYPE.MOCK }).length, 46);
  assert.equal(listCatalog(sig, { canonicalType: CANONICAL_TYPE.CHAPTER }).length, 7);
  assert.equal(listCatalog(sig, { canonicalType: CANONICAL_TYPE.TRAINING_PLAN }).length, 20);
  assert.equal(listCatalog(sig, { canonicalType: CANONICAL_TYPE.REAL_EXAM }).length, 0);

  // Verify 844 displayTitle never leaks 891 as subject & preserves originalTitle
  for (const p of sig) {
    assert.ok(!/844\s*\/\s*891/.test(p.displayTitle), `Unnormalized 844/891 title: ${p.displayTitle}`);
    assert.ok(p.originalTitle);
  }

  // Verify ext paper_type preservation & original totalScore fidelity
  const extItems = listCatalog(catalog, { source: "ext" });
  assert.ok(extItems.some(p => p.paper_type === "real_pdf" || p.paper_type === "mock"));
  const math1987 = catalog.find(p => p.sub === "math" && p.year === 1987);
  if (math1987 && math1987.totalScore != null) {
    assert.ok(math1987.totalScore <= 150);
  }
  const custom100 = buildCatalog({
    vaultMeta: {
      "m1": { sub: "math", title: "1990真题", totalScore: 100 },
      "m2": { sub: "signal", title: "冲突卷", paperType: "chapter", totalScore: 100 },
      "m3": { sub: "english", title: "空分类卷", paperType: "" },
      "m4": { sub: "math", title: "null分类卷", paperType: null }
    },
    extExams: [
      { key: "m1", task: { vault_orig_key: "m1", paper_type: "real_pdf" } },
      { key: "m2", task: { vault_orig_key: "m2", paper_type: "mock" } }
    ]
  });
  const m1 = custom100.find(x => x.paperId === "m1");
  const m2 = custom100.find(x => x.paperId === "m2");
  const m3 = custom100.find(x => x.paperId === "m3");
  const m4 = custom100.find(x => x.paperId === "m4");
  assert.equal(m1.totalScore, 100);
  assert.equal(m1.paperType, null); // strictly preserves missing meta paperType
  assert.equal(m1.paper_type, "real_pdf");
  assert.equal(m1.canonicalType, CANONICAL_TYPE.REAL_EXAM);
  assert.equal(m2.paperType, "chapter");
  assert.equal(m2.paper_type, "mock");
  assert.equal(m2.canonicalType, CANONICAL_TYPE.CHAPTER);
  assert.equal(m3.paperType, "");
  assert.equal(m3.canonicalType, CANONICAL_TYPE.UNCLASSIFIED);
  assert.equal(m4.paperType, null);
  assert.equal(m4.canonicalType, CANONICAL_TYPE.UNCLASSIFIED);

  const cov = auditCoverage(catalog);
  assert.equal(cov.total, 190);
  assert.equal(cov.structuredReady, 115);
  assert.equal(cov.needsExtract, 47); // 37 math real_pdf + 10 swu844 practice solutions
  assert.equal(cov.missingOrShell, 28);
});

test("answer-gate blocks aiReport-only/partial/closed/unsubmitted and preserves legacyUnlocked", () => {
  // Submitted + unconfirmed (e.g. only aiReport) -> LOCKED
  assert.equal(gateStatus({ submitted: true, confirmedScore: false }).unlocked, false);
  // Closed exam period -> LOCKED
  assert.equal(assertCanView({ submitted: true, confirmedScore: true, closedPeriod: true }).code, GATE_REASON.CLOSED_PERIOD);
  // Partial grading only -> LOCKED
  assert.equal(gateStatus({ submitted: true, confirmedScore: true, partialOnly: true }).unlocked, false);
  // Confirmed + submitted + not closed -> UNLOCKED
  assert.equal(gateStatus({ submitted: true, confirmedScore: true, closedPeriod: false }).unlocked, true);
  // Submitted + aiReport only (no confirmedScore) -> LOCKED
  assert.equal(gateStatus({ submitted: true, aiReport: "looks good", confirmedScore: false }).unlocked, false);
  // Closed exam period overrides even legacyUnlocked -> LOCKED
  assert.equal(assertCanView({ legacyUnlocked: true, closedPeriod: true }).code, GATE_REASON.CLOSED_PERIOD);
  // Legacy unlocked outside closed period -> stays UNLOCKED
  assert.equal(gateStatus({ legacyUnlocked: true, submitted: false, confirmedScore: false }).unlocked, true);
});

test("answer-service separates resolveForGrading from gated resolveForDisplay (zero leakage)", async () => {
  const catalog = loadRealCatalogData();
  const sample = getPaper(catalog, "swu844-mock-01");
  const svc = createAnswerService({
    catalog,
    sealedLoader: async () => ({ sections: [{ items: [{ no: 1, a: "SECRET_ANSWER" }] }] })
  });

  const internal = await svc.resolveForGrading(sample.paperId);
  assert.equal(internal.items.length, 1);

  const locked = await svc.resolveForDisplay(sample.paperId, { submitted: true, confirmedScore: false });
  assert.equal(locked.locked, true);
  assert.deepEqual(locked.items, []);

  const unlocked = await svc.resolveForDisplay(sample.paperId, { submitted: true, confirmedScore: true });
  assert.equal(unlocked.locked, false);
  assert.equal(unlocked.items[0].answer, "SECRET_ANSWER");
});

test("question/sub-question matcher and rubric-service generation", async () => {
  const res = matchItems(
    [{ itemId: "q1", no: "1", subNo: "1" }, { itemId: "q2", no: "2" }],
    [{ no: "1", subNo: "1", answer: "A" }]
  );
  assert.equal(res.matched.length, 1);
  assert.deepEqual(res.unmatched, ["q2"]);

  const rubSvc = createRubricService();
  const rub = await rubSvc.getOrGenerate("p1", {
    sections: [{ title: "一", items: [{ no: 1, score: 10, a: "x" }] }]
  });
  assert.equal(rub.source, "generated");
  assert.equal(rub.status, "needs_review");
  assert.equal(rubSvc.validate(rub).ok, true);
});
