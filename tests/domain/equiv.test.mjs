import test from "node:test";
import assert from "node:assert/strict";
import { proveEquivalent } from "../../app/domain/math/equiv.js";
import { VERDICT } from "../../app/domain/grading/types.js";

test("T0 structural equivalence (commutativity, associativity, unicode)", () => {
  assert.equal(proveEquivalent("a + b", "b + a").verdict, VERDICT.MET);
  assert.equal(proveEquivalent("2x * y", "y * 2 * x").verdict, VERDICT.MET);
  assert.equal(proveEquivalent("(x − 1)eˣ", "(x - 1)*e^x").verdict, VERDICT.MET);
});

test("T1 polynomial/rational canonicalization and counterexample", () => {
  assert.equal(proveEquivalent("(x - 1)e^x", "x*e^x - e^x").verdict, VERDICT.MET);
  assert.equal(proveEquivalent("(x + 1)^2", "x^2 + 2x + 1").verdict, VERDICT.MET);
  assert.equal(proveEquivalent("(x + 1)e^x", "(x - 1)e^x").verdict, VERDICT.NOT_MET);
});

test("T2 bounded rewrite whitelist", () => {
  assert.equal(proveEquivalent("sin(x)^2 + cos(x)^2", "1").verdict, VERDICT.MET);
  assert.equal(proveEquivalent("ln(e^x)", "x").verdict, VERDICT.MET);
});

test("domain constraint preservation (0/(x-1), 0*(1/x)), integral constant +C/+D, and equation sets", () => {
  // Pre-normalization domain loss protection
  assert.equal(proveEquivalent("0/(x - 1)", "0").verdict, VERDICT.UNCERTAIN);
  assert.equal(proveEquivalent("0*(1/(x - 1))", "0").verdict, VERDICT.UNCERTAIN);
  assert.equal(proveEquivalent("(x^2 - 1)/(x - 1)", "x + 1").verdict, VERDICT.UNCERTAIN);

  // Indefinite integral constant: x+C == x+D when requireConstant=true, NOT against x / x+0 / x+1 or in normal algebra
  assert.equal(proveEquivalent("x + C", "x + D", { requireConstant: true }).verdict, VERDICT.MET);
  assert.equal(proveEquivalent("x + C", "x", { requireConstant: true }).verdict, VERDICT.NOT_MET);
  assert.equal(proveEquivalent("x + C", "x + 0", { requireConstant: true }).verdict, VERDICT.NOT_MET);
  assert.equal(proveEquivalent("x + C", "x + 1", { requireConstant: true }).verdict, VERDICT.NOT_MET);
  assert.equal(proveEquivalent("x + C", "x + D", { requireConstant: false }).verdict, VERDICT.NOT_MET);
  assert.equal(proveEquivalent("(x - 1)e^x", "(x - 1)e^x + C", { requireConstant: true }).verdict, VERDICT.NOT_MET);
  assert.equal(proveEquivalent("(x - 1)e^x + C", "x*e^x - e^x + D", { requireConstant: true }).verdict, VERDICT.MET);

  // Equation solution sets: proven element equivalence vs unproven -> uncertain; never strip constants in sets
  assert.equal(proveEquivalent("{2, -1}", "{-1, 1 + 1}", { isEquationSet: true }).verdict, VERDICT.MET);
  assert.equal(proveEquivalent("{x + C}", "{x + D}", { isEquationSet: true }).verdict, VERDICT.NOT_MET);
  assert.equal(proveEquivalent("{2}", "{-1, 2}", { isEquationSet: true }).verdict, VERDICT.NOT_MET);
  assert.equal(proveEquivalent("{sin(2x)}", "{2*sin(x)*cos(x)}", { isEquationSet: true }).verdict, VERDICT.UNCERTAIN);
});
