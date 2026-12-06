/* Unified grading service: orchestrates session, images, deterministic engine, optional LLM, manual override, and finalize. */
import { createRun, createSession, GRADING_MODE, RUN_STATUS, SESSION_STATUS } from "../domain/grading/types.js";
import { judgeItem } from "../domain/grading/engine.js";
import { applyManual as applyManualDomain, finalize as finalizeDomain, scoreSession } from "../domain/grading/scoring.js";
import { flattenRubricItems } from "../domain/grading/rubric.js";
import { ingestImages } from "../domain/paper-image/pipeline.js";
import { SCORE_TYPE } from "../domain/score/model.js";

let seq = 0;
const nextId = p => `${p}_${Date.now().toString(36)}_${++seq}`;

export function createGradingService({ repo, scoreService = null, imageRepo = null } = {}) {
  if (!repo) throw new Error("grading-service requires a repo");
  const requestCache = new Map();

  return {
    async createSession({ paperId, attemptId = null, entry = "topbar", rubricVersion = "r1", mode = GRADING_MODE.STANDARD }) {
      const aid = attemptId || nextId("att");
      const existingAtt = await repo.get("attempts", aid);
      if (!existingAtt) {
        await repo.put("attempts", { attemptId: aid, paperId, status: "active", createdAt: new Date().toISOString() });
      }
      const session = createSession({ sessionId: nextId("ses"), attemptId: aid, paperId, entry, rubricVersion, mode });
      await repo.put("sessions", session);
      return session;
    },

    async addImages(sessionId, files = []) {
      const ses = await repo.get("sessions", sessionId);
      if (!ses) throw new Error(`Session not found: ${sessionId}`);
      const res = ingestImages(files);
      if (imageRepo) {
        for (const img of res.accepted) {
          await imageRepo.put("originals", { ...img, sessionId });
        }
      }
      return res;
    },

    async runAuto(sessionId, { rubric, submissions = {}, cacheKey = null } = {}) {
      const ses = await repo.get("sessions", sessionId);
      if (!ses) throw new Error(`Session not found: ${sessionId}`);

      if (cacheKey && requestCache.has(cacheKey)) {
        return requestCache.get(cacheKey);
      }

      const items = flattenRubricItems(rubric);
      const runItems = items.map(it => judgeItem(it, submissions[it.itemId]));
      const run = createRun({
        runId: nextId("run"),
        sessionId,
        type: "engine",
        rubricVersion: rubric.version || "r1",
        status: RUN_STATUS.DONE,
        items: runItems
      });
      await repo.put("runs", run);

      const scored = scoreSession({ rubric, runItems, manualOverrides: ses.manual || [] });
      ses.activeRunId = run.runId;
      ses.runIds = [...(ses.runIds || []), run.runId];
      ses.status = scored.unresolved.length ? SESSION_STATUS.NEEDS_REVIEW : SESSION_STATUS.GRADING;
      ses.revision = (ses.revision || 1) + 1;
      ses.updatedAt = new Date().toISOString();
      await repo.put("sessions", ses);

      const out = { runId: run.runId, status: ses.status, scored, unresolved: scored.unresolved };
      if (cacheKey) requestCache.set(cacheKey, out);
      return out;
    },

    async applyManual(sessionId, override, rubric) {
      const ses = await repo.get("sessions", sessionId);
      if (!ses) throw new Error(`Session not found: ${sessionId}`);
      ses.manual = applyManualDomain(ses.manual || [], override);
      ses.revision = (ses.revision || 1) + 1;
      ses.updatedAt = new Date().toISOString();
      await repo.put("sessions", ses);

      const activeRun = ses.activeRunId ? await repo.get("runs", ses.activeRunId) : null;
      const scored = scoreSession({ rubric, runItems: activeRun?.items || [], manualOverrides: ses.manual });
      return { session: ses, scored };
    },

    async finalize(sessionId, { rubric, sub = "general", title = "", formalExamKey = null } = {}) {
      const ses = await repo.get("sessions", sessionId);
      if (!ses) throw new Error(`Session not found: ${sessionId}`);
      const activeRun = ses.activeRunId ? await repo.get("runs", ses.activeRunId) : null;
      const scored = scoreSession({ rubric, runItems: activeRun?.items || [], manualOverrides: ses.manual || [] });
      const fin = finalizeDomain(scored);
      if (!fin.ok) return fin;

      ses.status = SESSION_STATUS.CONFIRMED;
      ses.revision = (ses.revision || 1) + 1;
      ses.updatedAt = new Date().toISOString();
      await repo.put("sessions", ses);

      if (scoreService) {
        await scoreService.record({
          scoreId: `sc_${sessionId}`,
          type: formalExamKey ? SCORE_TYPE.FORMAL_EXAM : SCORE_TYPE.PRACTICE,
          paperId: ses.paperId,
          attemptId: ses.attemptId,
          sessionId: ses.sessionId,
          examKey: formalExamKey,
          sub,
          title: title || ses.paperId,
          score: fin.finalScore,
          maxScore: fin.maxTotal,
          confirmed: true
        });
      }
      return fin;
    },

    getSession: sessionId => repo.get("sessions", sessionId),
    listSessions: async (filter = {}) => {
      const all = await repo.getAll("sessions");
      return all.filter(s => (!filter.paperId || s.paperId === filter.paperId) && (!filter.status || s.status === filter.status));
    }
  };
}
