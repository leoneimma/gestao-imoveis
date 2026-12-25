import { test } from "node:test";
import assert from "node:assert/strict";
import { codinomeImovel, definirCodinome } from "../src/lib/codinome.ts";

test("codinome: iniciais da rua e número com quatro algarismos", () => {
  assert.equal(codinomeImovel("Rua das Flores Amarelas", "95"), "FA0095");
  assert.equal(codinomeImovel("Avenida Três de Maio", "1.016"), "TM1016");
  assert.equal(codinomeImovel("Travessa Ângelo da Silva Prado", "7-A"), "AS0007");
  assert.equal(codinomeImovel("Rua Flórida", "0095"), "FL0095"); // uma palavra só: duas primeiras letras
});

test("codinome: sem número vale 0000 e o que não cabe na regra não é inventado", () => {
  assert.equal(codinomeImovel("Estrada das Palmeiras", null), "PA0000");
  assert.equal(codinomeImovel("Rua das Palmeiras", "s/n"), "PA0000");
  assert.equal(codinomeImovel("Rua das Palmeiras", "12345"), null);
  assert.equal(codinomeImovel(null, "10"), null);
});

test("codinome digitado é conferido", () => {
  assert.deepEqual(definirCodinome("fa 0095", null, null), { codinome: "FA0095" });
  assert.deepEqual(definirCodinome(null, "Rua das Flores Amarelas", "95"), { codinome: "FA0095" });
  assert.ok("erro" in definirCodinome("Edifício Primavera", "Rua X", "1"));
  assert.ok("erro" in definirCodinome(null, null, null));
});
