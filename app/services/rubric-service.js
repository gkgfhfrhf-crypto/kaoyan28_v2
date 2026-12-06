/* Front-loaded rubric service (Mandatory Correction VI): generate/validate/save/reuse rubrics. */
import { parseRubric, validateRubric } from "../domain/grading/rubric.js";

export function createRubricService({ repo = null } = {}) {
  return {
    async getOrGenerate(paperId, sealedPaper = null) {
      if (repo) {
        const all = await repo.getAll("rubrics");
        const hit = all.find(r => r.paperId === paperId);
        if (hit) return hit;
      }
      if (sealedPaper?.sections) {
        const sections = sealedPaper.sections.map((sec, si) => ({
          sectionId: `sec_${si + 1}`,
          title: sec.title || `第 ${si + 1} 部分`,
          items: (sec.items || []).map((it, ii) => ({
            itemId: `${paperId}__q_${si + 1}_${ii + 1}`,
            no: String(it.no ?? ii + 1),
            type: it.type || "step",
            max: Number(it.score || it.max || 0),
            expected: it.a ?? null
          }))
        }));
        const gen = parseRubric({
          rubricId: `rub_${paperId}_v1`,
          paperId,
          version: "r1",
          source: "generated",
          status: "needs_review",
          sections
        });
        return gen;
      }
      return null;
    },

    validate(rubric) {
      return validateRubric(rubric);
    },

    async save(rubric) {
      const check = validateRubric(rubric);
      if (!check.ok) throw new Error(`Invalid rubric: ${check.errors.join("; ")}`);
      if (repo) await repo.put("rubrics", rubric);
      return rubric;
    }
  };
}
