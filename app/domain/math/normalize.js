/* Pure math expression tokenizer, AST parser, and canonical normalizer (zero DOM/IO). */

const SUPERSCRIPT_MAP = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
  "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9",
  "⁺": "+", "⁻": "-", "ˣ": "x", "ⁿ": "n", "ᵗ": "t"
};

const KNOWN_FUNCS = new Set(["sin", "cos", "tan", "ln", "log", "exp", "sqrt", "abs"]);

export function preprocessMathString(input) {
  let s = String(input ?? "").trim();
  if (!s) return "";
  // Normalize unicode operators & superscripts
  s = s.replace(/[−–—]/g, "-").replace(/[×·]/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  s = s.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ˣⁿᵗ]+)/g, m => {
    const mapped = [...m].map(ch => SUPERSCRIPT_MAP[ch] || ch).join("");
    return `^(${mapped})`;
  });
  return s;
}

export function tokenizeMath(raw) {
  const s = preprocessMathString(raw);
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      const num = Number(s.slice(i, j));
      if (!Number.isFinite(num)) throw new Error(`Invalid number: ${s.slice(i, j)}`);
      tokens.push({ type: "num", value: num });
      i = j;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
      const word = s.slice(i, j);
      if (KNOWN_FUNCS.has(word.toLowerCase())) {
        tokens.push({ type: "func", value: word.toLowerCase() });
      } else if (word.toLowerCase() === "pi") {
        tokens.push({ type: "id", value: "pi" });
      } else {
        // Split implicit single-letter variables like xe -> x, e
        for (const c of word) tokens.push({ type: "id", value: c });
      }
      i = j;
      continue;
    }
    if ("+-*/^(),".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected character in math expression: ${ch}`);
  }

  // Insert implicit multiplication tokens
  const out = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = out[out.length - 1];
    if (prev) {
      const prevIsVal = prev.type === "num" || prev.type === "id" || (prev.type === "op" && prev.value === ")");
      const curStartsVal = cur.type === "id" || cur.type === "func" || (cur.type === "op" && cur.value === "(");
      if (prevIsVal && curStartsVal) {
        out.push({ type: "op", value: "*" });
      }
    }
    out.push(cur);
  }
  return out;
}

export function parseMathAst(raw) {
  const tokens = tokenizeMath(raw);
  if (!tokens.length) throw new Error("Empty math expression");
  let pos = 0;
  const peek = () => tokens[pos] || null;
  const next = () => tokens[pos++];

  function parseAdd() {
    let left = parseMul();
    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = next().value;
      const right = parseMul();
      left = op === "+" ? { type: "add", args: [left, right] } : { type: "add", args: [left, { type: "neg", arg: right }] };
    }
    return left;
  }

  function parseMul() {
    let left = parseUnary();
    while (peek()?.type === "op" && (peek().value === "*" || peek().value === "/")) {
      const op = next().value;
      const right = parseUnary();
      left = op === "*" ? { type: "mul", args: [left, right] } : { type: "div", num: left, den: right };
    }
    return left;
  }

  function parseUnary() {
    if (peek()?.type === "op" && peek().value === "+") { next(); return parseUnary(); }
    if (peek()?.type === "op" && peek().value === "-") { next(); return { type: "neg", arg: parseUnary() }; }
    return parsePow();
  }

  function parsePow() {
    let base = parsePrimary();
    if (peek()?.type === "op" && peek().value === "^") {
      next();
      const exp = parseUnary();
      base = { type: "pow", base, exp };
    }
    return base;
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error("Unexpected end of math expression");
    if (t.type === "num") { next(); return { type: "num", value: t.value }; }
    if (t.type === "id") { next(); return { type: "id", value: t.value }; }
    if (t.type === "func") {
      const fn = next().value;
      if (peek()?.type === "op" && peek().value === "(") {
        next();
        const arg = parseAdd();
        if (peek()?.type !== "op" || peek().value !== ")") throw new Error(`Missing ')' for ${fn}`);
        next();
        return { type: "call", fn, arg };
      }
      return { type: "call", fn, arg: parseUnary() };
    }
    if (t.type === "op" && t.value === "(") {
      next();
      const inner = parseAdd();
      if (peek()?.type !== "op" || peek().value !== ")") throw new Error("Missing ')'");
      next();
      return inner;
    }
    throw new Error(`Unexpected token: ${JSON.stringify(t)}`);
  }

  const ast = parseAdd();
  if (pos < tokens.length) throw new Error(`Trailing token: ${JSON.stringify(tokens[pos])}`);
  return ast;
}

export function astToKey(node) {
  if (!node) return "";
  switch (node.type) {
    case "num": return `N(${Number(node.value)})`;
    case "id": return `V(${node.value})`;
    case "neg": return `NEG(${astToKey(node.arg)})`;
    case "add": return `ADD(${node.args.map(astToKey).join(",")})`;
    case "mul": return `MUL(${node.args.map(astToKey).join(",")})`;
    case "div": return `DIV(${astToKey(node.num)},${astToKey(node.den)})`;
    case "pow": return `POW(${astToKey(node.base)},${astToKey(node.exp)})`;
    case "call": return `FN_${node.fn}(${astToKey(node.arg)})`;
    default: return JSON.stringify(node);
  }
}

export function normalizeAst(node) {
  if (!node) return node;
  if (node.type === "num" || node.type === "id") return node;
  if (node.type === "neg") {
    const a = normalizeAst(node.arg);
    if (a.type === "num") return { type: "num", value: -a.value };
    if (a.type === "neg") return a.arg;
    return { type: "mul", args: [{ type: "num", value: -1 }, a] };
  }
  if (node.type === "call") {
    const arg = normalizeAst(node.arg);
    if (node.fn === "exp") return normalizeAst({ type: "pow", base: { type: "id", value: "e" }, exp: arg });
    return { type: "call", fn: node.fn, arg };
  }
  if (node.type === "pow") {
    const base = normalizeAst(node.base);
    const exp = normalizeAst(node.exp);
    if (exp.type === "num" && exp.value === 1) return base;
    if (exp.type === "num" && exp.value === 0) return { type: "num", value: 1 };
    if (base.type === "num" && exp.type === "num") return { type: "num", value: Math.pow(base.value, exp.value) };
    return { type: "pow", base, exp };
  }
  if (node.type === "div") {
    const num = normalizeAst(node.num);
    const den = normalizeAst(node.den);
    if (den.type === "num" && den.value === 1) return num;
    if (num.type === "num" && num.value === 0) return { type: "num", value: 0 };
    return { type: "div", num, den };
  }
  if (node.type === "add") {
    const flat = [];
    for (const rawArg of node.args) {
      const a = normalizeAst(rawArg);
      if (a.type === "add") flat.push(...a.args);
      else flat.push(a);
    }
    let numSum = 0;
    const rest = [];
    for (const a of flat) {
      if (a.type === "num") numSum += a.value;
      else rest.push(a);
    }
    if (numSum !== 0 || rest.length === 0) rest.push({ type: "num", value: numSum });
    rest.sort((x, y) => astToKey(x).localeCompare(astToKey(y)));
    return rest.length === 1 ? rest[0] : { type: "add", args: rest };
  }
  if (node.type === "mul") {
    const flat = [];
    for (const rawArg of node.args) {
      const a = normalizeAst(rawArg);
      if (a.type === "mul") flat.push(...a.args);
      else flat.push(a);
    }
    let numProd = 1;
    const rest = [];
    for (const a of flat) {
      if (a.type === "num") numProd *= a.value;
      else rest.push(a);
    }
    if (numProd === 0) return { type: "num", value: 0 };
    if (numProd !== 1 || rest.length === 0) rest.push({ type: "num", value: numProd });
    rest.sort((x, y) => astToKey(x).localeCompare(astToKey(y)));
    return rest.length === 1 ? rest[0] : { type: "mul", args: rest };
  }
  return node;
}

export function normalizeExpr(raw) {
  return normalizeAst(parseMathAst(raw));
}

export function extractDomainConstraints(ast, out = []) {
  if (!ast) return out;
  if (ast.type === "div") {
    out.push({ kind: "nonzero", expr: astToKey(normalizeAst(ast.den)) });
    extractDomainConstraints(ast.num, out);
    extractDomainConstraints(ast.den, out);
  } else if (ast.type === "call") {
    if (ast.fn === "ln" || ast.fn === "log") {
      const inner = normalizeAst(ast.arg);
      const isAlwaysPositiveExp = inner.type === "pow" && inner.base.type === "id" && inner.base.value === "e";
      if (!isAlwaysPositiveExp) out.push({ kind: "positive", expr: astToKey(inner) });
    } else if (ast.fn === "sqrt") {
      out.push({ kind: "nonnegative", expr: astToKey(normalizeAst(ast.arg)) });
    }
    extractDomainConstraints(ast.arg, out);
  } else if (ast.type === "add" || ast.type === "mul") {
    for (const a of ast.args) extractDomainConstraints(a, out);
  } else if (ast.type === "pow") {
    extractDomainConstraints(ast.base, out);
    extractDomainConstraints(ast.exp, out);
  } else if (ast.type === "neg") {
    extractDomainConstraints(ast.arg, out);
  }
  return out;
}

export function hasIntegralConstant(raw) {
  const s = preprocessMathString(raw);
  return /(?:^|[+-])(?:[CDK](?:_?\d+)?)(?=[+-]|$)/.test(s);
}

export function stripIntegralConstant(raw) {
  const s = preprocessMathString(raw);
  return s
    .replace(/[+-](?:[CDK](?:_?\d+)?)(?=[+-]|$)/g, "")
    .replace(/^(?:[CDK](?:_?\d+)?)\+/, "");
}
