import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");
const APP_DIR = path.join(ROOT, "app");

// Known baseline exceptions frozen at Stage 0 (each must expire at its target stage)
const KNOWN_CORE_TO_PAGES = new Set(["app/core/sync.js -> app/pages/notes.js"]);
const KNOWN_CYCLES = new Set(["app/core/auto-grade.js <-> app/core/modal.js"]);

function walkJs(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJs(full, out);
    else if (entry.isFile() && entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

function getImports(filePath) {
  const src = fs.readFileSync(filePath, "utf8");
  const specs = [];
  const re = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?["'](\.[^"']+)["']/g;
  let m;
  while ((m = re.exec(src))) {
    const resolved = path.resolve(path.dirname(filePath), m[1]);
    specs.push(path.relative(ROOT, resolved).replace(/\\/g, "/"));
  }
  return specs;
}

test("domain/* has zero DOM, window, localStorage, fetch, or upper-layer imports", () => {
  const domainDir = path.join(APP_DIR, "domain");
  const files = walkJs(domainDir);
  for (const f of files) {
    const rel = path.relative(ROOT, f).replace(/\\/g, "/");
    const src = fs.readFileSync(f, "utf8");
    assert.ok(!/\b(?:document|window|localStorage|indexedDB|fetch)\b/.test(src), `DOM/IO global forbidden in ${rel}`);
    for (const imp of getImports(f)) {
      assert.ok(
        imp.startsWith("app/domain/") || imp === "app/core/utils.js",
        `Forbidden import in ${rel}: ${imp}`
      );
    }
  }
});

test("core/* does not import pages/* outside frozen Stage 0 exception list", () => {
  const coreFiles = walkJs(path.join(APP_DIR, "core"));
  const violations = [];
  for (const f of coreFiles) {
    const rel = path.relative(ROOT, f).replace(/\\/g, "/");
    for (const imp of getImports(f)) {
      if (imp.startsWith("app/pages/")) {
        const edge = `${rel} -> ${imp}`;
        if (!KNOWN_CORE_TO_PAGES.has(edge)) violations.push(edge);
      }
    }
  }
  assert.deepEqual(violations, []);
});

test("no new 2-node import cycles outside frozen Stage 0 exception list", () => {
  const all = walkJs(APP_DIR);
  const graph = new Map();
  for (const f of all) {
    const rel = path.relative(ROOT, f).replace(/\\/g, "/");
    graph.set(rel, new Set(getImports(f)));
  }
  const unexpected = [];
  for (const [a, deps] of graph.entries()) {
    for (const b of deps) {
      if (a < b && graph.get(b)?.has(a)) {
        const pair = `${a} <-> ${b}`;
        if (!KNOWN_CYCLES.has(pair)) unexpected.push(pair);
      }
    }
  }
  assert.deepEqual(unexpected, []);
});
