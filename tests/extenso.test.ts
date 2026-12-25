import { test } from "node:test";
import assert from "node:assert/strict";
import { moedaExtenso, inteiroExtenso, dataExtenso } from "../src/lib/extenso.ts";

test("valores por extenso", () => {
  assert.equal(moedaExtenso(2000), "dois mil reais");
  assert.equal(moedaExtenso(1100), "mil e cem reais");
  assert.equal(moedaExtenso(1800.5), "mil e oitocentos reais e cinquenta centavos");
  assert.equal(moedaExtenso(510.42), "quinhentos e dez reais e quarenta e dois centavos");
  assert.equal(moedaExtenso(1), "um real");
  assert.equal(moedaExtenso(2345.67), "dois mil, trezentos e quarenta e cinco reais e sessenta e sete centavos");
  assert.equal(inteiroExtenso(12), "doze");
  assert.equal(inteiroExtenso(100), "cem");
  assert.equal(inteiroExtenso(101), "cento e um");
});

test("data por extenso", () => {
  assert.equal(dataExtenso("2026-08-01"), "01 de agosto de 2026");
});
