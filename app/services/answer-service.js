/* Answer service: strictly separates resolveForGrading (internal) from resolveForDisplay (gated). */
import { assertCanView } from "../domain/paper/answer-gate.js";
import { ANSWER_KIND, ANSWER_STATUS, auditCoverage } from "../domain/answer/model.js";
import { getPaper } from "../domain/paper/catalog.js";

export function createAnswerService({ catalog = [], sealedLoader = null, repo = null } = {}) {
  const cache = new Map();

  async function resolveForGrading(paperId) {
    if (cache.has(paperId)) return cache.get(paperId);
    const paper = getPaper(catalog, paperId);
    const items = [];
    let status = ANSWER_STATUS.MISSING;
    let kind = ANSWER_KIND.SEALED;

    if (sealedLoader) {
      const sealed = await sealedLoader(paperId);
      if (sealed?.sections) {
        for (const sec of sealed.sections) {
          for (const it of sec.items || []) {
            if (it.a != null) items.push({ no: String(it.no ?? it.n ?? ""), answer: it.a, kind: ANSWER_KIND.SEALED });
          }
        }
        if (items.length) status = ANSWER_STATUS.READY;
      }
    }

    if (!items.length && repo) {
      const allUser = await repo.getAll("answer_items");
      const userHits = allUser.filter(x => x.paperId === paperId);
      if (userHits.length) {
        items.push(...userHits);
        kind = ANSWER_KIND.USER;
        status = ANSWER_STATUS.READY;
      }
    }

    if (!items.length && paper?.answerRefs?.length) {
      status = paper.answerRefs[0].status || ANSWER_STATUS.NEEDS_EXTRACT;
      kind = paper.answerRefs[0].kind;
    }

    const bundle = { paperId, kind, status, items, refs: paper?.answerRefs || [] };
    cache.set(paperId, bundle);
    return bundle;
  }

  async function resolveForDisplay(paperId, gateCtx = null) {
    const check = assertCanView(gateCtx || {});
    if (!check.ok) {
      return { locked: true, code: check.code, gate: check.status, items: [], refs: [] };
    }
    const bundle = await resolveForGrading(paperId);
    return { locked: false, code: "UNLOCKED", gate: check.status, ...bundle };
  }

  async function registerUserAnswer(paperId, items = []) {
    if (!repo) throw new Error("repo required for registerUserAnswer");
    const sourceId = `user_ans::${paperId}`;
    await repo.put("answer_sources", {
      sourceId,
      paperId,
      kind: ANSWER_KIND.USER,
      version: "u1",
      status: ANSWER_STATUS.READY,
      humanVerified: true,
      updatedAt: new Date().toISOString()
    });
    for (let i = 0; i < items.length; i++) {
      await repo.put("answer_items", {
        answerItemId: `${sourceId}::${i + 1}`,
        sourceId,
        paperId,
        no: String(items[i].no ?? i + 1),
        subNo: items[i].subNo ?? null,
        answer: items[i].answer
      });
    }
    cache.delete(paperId);
    return { sourceId, count: items.length };
  }

  return {
    resolveForGrading,
    resolveForDisplay,
    registerUserAnswer,
    invalidate: paperId => { cache.delete(paperId); },
    auditCoverage: () => auditCoverage(catalog)
  };
}
