import { test } from "node:test";
import assert from "node:assert/strict";
import { ratear } from "../src/lib/rateio.ts";

test("rateio fecha exatamente o valor", () => {
  const p = ratear(100, [1, 1, 1]);
  assert.deepEqual(p, [33.34, 33.33, 33.33]);
  assert.equal(Math.round(p.reduce((s, v) => s + v, 0) * 100), 10000);
});

test("rateio por percentual dos proprietários", () => {
  assert.deepEqual(ratear(1000, [65, 35]), [650, 350]);
  assert.deepEqual(ratear(0.05, [65, 35]), [0.03, 0.02]);
});

test("pesos zerados não recebem nada", () => {
  assert.deepEqual(ratear(10, [0, 0]), [0, 0]);
  assert.deepEqual(ratear(10, [0, 2]), [0, 10]);
});

import { num } from "../src/lib/form.ts";
import { numero, paraCampo } from "../src/lib/format.ts";
const fd = (v: string) => { const f = new FormData(); f.set("x", v); return f; };
test("leitura de números no padrão brasileiro", () => {
  assert.equal(num(fd("1.234,56"), "x"), 1234.56);
  assert.equal(num(fd("33,5"), "x"), 33.5);
  assert.equal(num(fd("1.500"), "x"), 1500);
  assert.equal(num(fd("R$ 2.000.000"), "x"), 2000000);
  assert.equal(num(fd("12.5"), "x"), 12.5);
});
test("exibição com vírgula decimal", () => {
  assert.equal(numero(1234.5), "1.234,5");
  assert.equal(paraCampo(45.75), "45,75");
  assert.equal(paraCampo(null), "");
});
