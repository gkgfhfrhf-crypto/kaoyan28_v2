/* Attempt & localized single-item regrade service (never regrades unrelated items). */
import { createRun, RUN_STATUS } from "../domain/grading/types.js";
import { judgeItem } from "../domain/grading/engine.js";
import { flattenRubricItems } from "../domain/grading/rubric.js";

let seq = 0;
const nextId = p => `${p}_${Date.now().toString(36)}_${++seq}`;

export function createAttemptService({ repo } = {}) {
  if (!repo) throw new Error("attempt-service requires a repo");

  return {
    async reAnswer(paperId) {
      const attempt = {
        attemptId: nextId("att"),
        paperId,
        status: "active",
        createdAt: new Date().toISOString()
      };
      await repo.put("attempts", attempt);
      return attempt;
    },

    async regradeItem(sessionId, itemId, { rubric, submission }) {
      const ses = await repo.get("sessions", sessionId);
      if (!ses || !ses.activeRunId) throw new Error(`Active run not found for session: ${sessionId}`);
      const prevRun = await repo.get("runs", ses.activeRunId);
      const itemDef = flattenRubricItems(rubric).find(it => it.itemId === itemId);
      if (!itemDef) throw new Error(`Rubric item not found: ${itemId}`);

      const updatedItem = judgeItem(itemDef, submission);
      // Only replace target itemId; all unrelated items remain untouched!
      const nextItems = (prevRun.items || []).map(it => (it.itemId === itemId ? updatedItem : it));
      const nextRun = createRun({
        runId: nextId("run"),
        sessionId,
        type: "engine",
        rubricVersion: rubric.version || "r1",
        status: RUN_STATUS.DONE,
        items: nextItems
      });
      await repo.put("runs", nextRun);
      ses.activeRunId = nextRun.runId;
      ses.runIds = [...(ses.runIds || []), nextRun.runId];
      ses.revision = (ses.revision || 1) + 1;
      await repo.put("sessions", ses);
      return { runId: nextRun.runId, updatedItem };
    },

    diffRuns(runA, runB) {
      const mapA = new Map((runA?.items || []).map(i => [i.itemId, i]));
      const mapB = new Map((runB?.items || []).map(i => [i.itemId, i]));
      const changes = [];
      for (const id of new Set([...mapA.keys(), ...mapB.keys()])) {
        const a = mapA.get(id);
        const b = mapB.get(id);
        if (a?.verdict !== b?.verdict || a?.outcomeKind !== b?.outcomeKind) {
          changes.push({ itemId: id, before: a?.verdict ?? null, after: b?.verdict ?? null });
        }
      }
      return changes;
    }
  };
}
