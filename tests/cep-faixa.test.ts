import { test } from "node:test";
import assert from "node:assert/strict";
import { numeroNaFaixa } from "../src/lib/cep-faixa.ts";

test("faixas de numeração do ViaCEP", () => {
  assert.equal(numeroNaFaixa("até 94/95", 50), true);
  assert.equal(numeroNaFaixa("até 94/95", 1234), false);
  assert.equal(numeroNaFaixa("de 0096/97 a 1653/1654", 1234), true);
  assert.equal(numeroNaFaixa("de 0096/97 a 1653/1654", 2000), false);
  assert.equal(numeroNaFaixa("de 1655/1656 ao fim", 2000), true);
  assert.equal(numeroNaFaixa("de 1001 a 1999 - lado ímpar", 1500), false);
  assert.equal(numeroNaFaixa("", 10), true);
});
