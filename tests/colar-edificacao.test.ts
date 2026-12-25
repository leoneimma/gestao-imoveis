import { test } from "node:test";
import assert from "node:assert/strict";
import { identificarEdificacao } from "../src/lib/colar-edificacao.ts";

test("edifício comercial com endereço completo", () => {
  const { dados: d } = identificarEdificacao("Edifício Primavera, prédio comercial com salas, situado na Rua das Flores, nº 100, bairro Centro, Santo Ângelo/RS, CEP 98801-000");
  assert.equal(d.nome, "Edifício Primavera");
  assert.equal(d.tipo, "comercial");
  assert.equal(d.logradouro, "Rua das Flores");
  assert.equal(d.numero, "100");
  assert.equal(d.bairro, "Centro");
  assert.equal(d.municipio_nome, "Santo Ângelo");
  assert.equal(d.uf, "RS");
  assert.equal(d.cep, "98801000");
});

test("rótulos em linhas", () => {
  const { dados: d } = identificarEdificacao("Nome: Residencial Primavera\nTipo: residencial\nAv. Brasil, 1500\nCentro, Ijuí - RS\nCEP 98700-000");
  assert.equal(d.nome, "Residencial Primavera");
  assert.equal(d.tipo, "residencial");
  assert.equal(d.logradouro, "Avenida Brasil");
  assert.equal(d.numero, "1500");
  assert.equal(d.municipio_nome, "Ijuí");
  assert.equal(d.cep, "98700000");
});
