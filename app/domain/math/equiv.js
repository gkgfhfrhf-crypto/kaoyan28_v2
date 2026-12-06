/* Pure math equivalence prover: T0 structural, T1 polynomial/rational canonical, T2 bounded rewrite.
 * Mandatory Correction I-6: checks domain constraints, integral constant +C, equation solution sets.
 * Numeric sampling is diagnostic evidence ONLY and NEVER proves equivalence. */
import {
  astToKey,
  extractDomainConstraints,
  hasIntegralConstant,
  normalizeAst,
  parseMathAst,
  preprocessMathString,
  stripIntegralConstant
} from "./normalize.js";
import { VERDICT } from "../grading/types.js";

// Represent a polynomial as Map<monomialKey, coeff> where monomialKey is sorted factor keys joined by "*"
function polyZero() { return new Map(); }
function polyConst(c) {
  const m = new Map();
  if (Math.abs(c) > 1e-12) m.set("", c);
  return m;
}
function polyAtom(key) {
  const m = new Map();
  m.set(key, 1);
  return m;
}
function polyAdd(a, b, sign = 1) {
  const out = new Map(a);
  for (const [k, v] of b.entries()) {
    const next = (out.get(k) || 0) + sign * v;
    if (Math.abs(next) < 1e-12) out.delete(k);
    else out.set(k, next);
  }
  return out;
}
function mulMonomialKey(k1, k2) {
  if (!k1) return k2;
  if (!k2) return k1;
  return [...k1.split("*"), ...k2.split("*")].sort().join("*");
}
function polyMul(a, b) {
  const out = new Map();
  for (const [k1, v1] of a.entries()) {
    for (const [k2, v2] of b.entries()) {
      const k = mulMonomialKey(k1, k2);
      const next = (out.get(k) || 0) + v1 * v2;
      if (Math.abs(next) < 1e-12) out.delete(k);
      else out.set(k, next);
    }
  }
  return out;
}
function polyScale(a, s) {
  if (Math.abs(s) < 1e-12) return polyZero();
  const out = new Map();
  for (const [k, v] of a.entries()) out.set(k, v * s);
  return out;
}
function polyIsZero(p) { return p.size === 0; }
function polyToKey(p) {
  return [...p.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, v]) => `${Math.round(v * 1e9) / 1e9}:${k}`)
    .join("|");
}

// Convert AST to rational form { num: Poly, den: Poly } for T1 canonicalization
function astToRational(node) {
  if (!node) return null;
  switch (node.type) {
    case "num": return { num: polyConst(node.value), den: polyConst(1) };
    case "id": return { num: polyAtom(`V(${node.value})`), den: polyConst(1) };
    case "neg": {
      const r = astToRational(node.arg);
      return r ? { num: polyScale(r.num, -1), den: r.den } : null;
    }
    case "add": {
      let acc = { num: polyZero(), den: polyConst(1) };
      for (const a of node.args) {
        const r = astToRational(a);
        if (!r) return null;
        acc = {
          num: polyAdd(polyMul(acc.num, r.den), polyMul(r.num, acc.den)),
          den: polyMul(acc.den, r.den)
        };
      }
      return acc;
    }
    case "mul": {
      let acc = { num: polyConst(1), den: polyConst(1) };
      for (const a of node.args) {
        const r = astToRational(a);
        if (!r) return null;
        acc = { num: polyMul(acc.num, r.num), den: polyMul(acc.den, r.den) };
      }
      return acc;
    }
    case "div": {
      const n = astToRational(node.num);
      const d = astToRational(node.den);
      if (!n || !d || polyIsZero(d.num)) return null;
      return { num: polyMul(n.num, d.den), den: polyMul(n.den, d.num) };
    }
    case "pow": {
      if (node.exp.type === "num" && Number.isInteger(node.exp.value) && node.exp.value >= 0 && node.exp.value <= 6) {
        const b = astToRational(node.base);
        if (!b) return null;
        let acc = { num: polyConst(1), den: polyConst(1) };
        for (let i = 0; i < node.exp.value; i++) {
          acc = { num: polyMul(acc.num, b.num), den: polyMul(acc.den, b.den) };
        }
        return acc;
      }
      // Treat non-polynomial power (e.g. e^x) as an atomic symbol for linear/polynomial T1 combination
      return { num: polyAtom(astToKey(normalizeAst(node))), den: polyConst(1) };
    }
    case "call":
      return { num: polyAtom(astToKey(normalizeAst(node))), den: polyConst(1) };
    default:
      return null;
  }
}

// T2 bounded rewrite whitelist: sin^2(u) + cos^2(u) -> 1, ln(e^u) -> u
function applyT2Rewrite(node) {
  if (!node) return node;
  if (node.type === "call" && node.fn === "ln") {
    const inner = applyT2Rewrite(node.arg);
    if (inner.type === "pow" && inner.base.type === "id" && inner.base.value === "e") {
      return inner.exp;
    }
    return { type: "call", fn: "ln", arg: inner };
  }
  if (node.type === "add") {
    const args = node.args.map(applyT2Rewrite);
    // Check for sin(u)^2 + cos(u)^2
    const sinMap = new Map();
    const cosMap = new Map();
    args.forEach((a, idx) => {
      if (a.type === "pow" && a.exp.type === "num" && a.exp.value === 2 && a.base.type === "call") {
        const k = astToKey(normalizeAst(a.base.arg));
        if (a.base.fn === "sin") sinMap.set(k, idx);
        if (a.base.fn === "cos") cosMap.set(k, idx);
      }
    });
    const used = new Set();
    const nextArgs = [];
    for (const [k, si] of sinMap.entries()) {
      if (cosMap.has(k)) {
        const ci = cosMap.get(k);
        used.add(si);
        used.add(ci);
        nextArgs.push({ type: "num", value: 1 });
      }
    }
    args.forEach((a, idx) => { if (!used.has(idx)) nextArgs.push(a); });
    return normalizeAst({ type: "add", args: nextArgs });
  }
  if (node.type === "mul") return normalizeAst({ type: "mul", args: node.args.map(applyT2Rewrite) });
  if (node.type === "div") return normalizeAst({ type: "div", num: applyT2Rewrite(node.num), den: applyT2Rewrite(node.den) });
  if (node.type === "pow") return normalizeAst({ type: "pow", base: applyT2Rewrite(node.base), exp: applyT2Rewrite(node.exp) });
  return node;
}

function compareEquationSets(studentRaw, expectedRaw) {
  const splitSet = s => preprocessMathString(s).replace(/^\{|\}$/g, "").split(/[,;]/).filter(Boolean);
  const sParts = splitSet(studentRaw);
  const eParts = splitSet(expectedRaw);
  if (!sParts.length || !eParts.length) {
    return { verdict: VERDICT.UNCERTAIN, tier: "set", reason: "方程解集为空或格式不明确", evidence: [] };
  }
  // Deduplicate provably identical elements within each set? No: reject duplicate length mismatch unless proven
  if (sParts.length !== eParts.length) {
    return { verdict: VERDICT.NOT_MET, tier: "set", reason: "方程解集元素数量不一致", evidence: [] };
  }
  const used = new Set();
  let hasUncertain = false;
  for (const sp of sParts) {
    let matched = false;
    let sawUncertain = false;
    for (let j = 0; j < eParts.length; j++) {
      if (used.has(j)) continue;
      const r = proveEquivalent(sp, eParts[j], { requireConstant: false, isEquationSet: false });
      if (r.verdict === VERDICT.MET) {
        used.add(j);
        matched = true;
        break;
      }
      if (r.verdict === VERDICT.UNCERTAIN) sawUncertain = true;
    }
    if (!matched) {
      if (sawUncertain) hasUncertain = true;
      else return { verdict: VERDICT.NOT_MET, tier: "set", reason: "方程解集存在不等价元素", evidence: [] };
    }
  }
  if (hasUncertain) {
    return { verdict: VERDICT.UNCERTAIN, tier: "set", reason: "方程解集含无法严格证明等价的元素，转入待核对", evidence: [] };
  }
  return { verdict: VERDICT.MET, tier: "T0-set", reason: "方程解集逐项严格等价", evidence: [] };
}

export function proveEquivalent(studentRaw, expectedRaw, opts = {}) {
  const { requireConstant = false, isEquationSet = false } = opts;
  try {
    if (isEquationSet) {
      return compareEquationSets(studentRaw, expectedRaw);
    }
    if (requireConstant) {
      const sHasC = hasIntegralConstant(studentRaw);
      const eHasC = hasIntegralConstant(expectedRaw);
      if (sHasC !== eHasC) {
        return {
          verdict: VERDICT.NOT_MET,
          tier: "constant-check",
          reason: eHasC ? "缺少不定积分常数 (+C/+D)" : "期望表达式不含任意积分常数，不得等价替换",
          evidence: [{ kind: "constant", studentHasConstant: sHasC, expectedHasConstant: eHasC }]
        };
      }
    }

    const sClean = requireConstant ? stripIntegralConstant(studentRaw) : studentRaw;
    const eClean = requireConstant ? stripIntegralConstant(expectedRaw) : expectedRaw;

    // Extract domain constraints BEFORE normalization so 0/(x-1) and 0*(1/x) never lose their domain restrictions!
    const sRawAst = parseMathAst(sClean);
    const eRawAst = parseMathAst(eClean);
    const sDom = new Set(extractDomainConstraints(sRawAst).map(c => `${c.kind}:${c.expr}`));
    const eDom = new Set(extractDomainConstraints(eRawAst).map(c => `${c.kind}:${c.expr}`));
    const domainMismatch = sDom.size !== eDom.size || [...sDom].some(x => !eDom.has(x));

    const sAst = normalizeAst(sRawAst);
    const eAst = normalizeAst(eRawAst);

    // T0: Structural equivalence (must also satisfy domain equivalence!)
    if (astToKey(sAst) === astToKey(eAst)) {
      if (domainMismatch) {
        return {
          verdict: VERDICT.UNCERTAIN,
          tier: "T0-domain",
          reason: "化简后结构一致但化简前定义域/分母非零条件不同，需人工核对",
          evidence: [{ kind: "domain", student: [...sDom], expected: [...eDom] }]
        };
      }
      return { verdict: VERDICT.MET, tier: "T0", reason: "结构等价", evidence: [] };
    }

    // T1: Polynomial / rational canonicalization
    const sRat = astToRational(sAst);
    const eRat = astToRational(eAst);
    if (sRat && eRat) {
      const diff = polyAdd(polyMul(sRat.num, eRat.den), polyMul(eRat.num, sRat.den), -1);
      if (polyIsZero(diff)) {
        if (domainMismatch) {
          return {
            verdict: VERDICT.UNCERTAIN,
            tier: "T1-domain",
            reason: "代数形式一致但定义域/分母非零条件不同，需人工核对",
            evidence: [{ kind: "domain", student: [...sDom], expected: [...eDom] }]
          };
        }
        return { verdict: VERDICT.MET, tier: "T1", reason: "多项式/有理式规范化等价", evidence: [] };
      }
      // If both expressions are pure polynomials/rationals over the same atoms and diff != 0, it's provably not_met
      const diffKey = polyToKey(diff);
      if (diffKey && !/FN_/.test(diffKey)) {
        return { verdict: VERDICT.NOT_MET, tier: "T1", reason: "多项式/有理式规范化差值非零", evidence: [{ kind: "diff", diffKey }] };
      }
    }

    // T2: Bounded rewrite whitelist
    const sT2 = normalizeAst(applyT2Rewrite(sAst));
    const eT2 = normalizeAst(applyT2Rewrite(eAst));
    if (astToKey(sT2) === astToKey(eT2)) {
      if (domainMismatch) {
        return {
          verdict: VERDICT.UNCERTAIN,
          tier: "T2-domain",
          reason: "有界重写后形式一致但定义域条件不同，需人工核对",
          evidence: [{ kind: "domain", student: [...sDom], expected: [...eDom] }]
        };
      }
      return { verdict: VERDICT.MET, tier: "T2", reason: "有界恒等重写等价", evidence: [] };
    }

    // Cannot strictly prove -> uncertain (numeric sampling never proves equivalence!)
    return {
      verdict: VERDICT.UNCERTAIN,
      tier: "unproven",
      reason: "无法在 T0/T1/T2 内严格证明等价，转入待核对",
      evidence: []
    };
  } catch (err) {
    return {
      verdict: VERDICT.UNCERTAIN,
      tier: "parse_error",
      reason: `表达式解析失败：${err?.message || err}`,
      evidence: []
    };
  }
}
