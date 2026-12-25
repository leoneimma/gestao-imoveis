import { test } from "node:test";
import assert from "node:assert/strict";
import { emVigor, situacaoSala } from "../src/lib/ocupacao.ts";

const c = (x = {}) => ({ status: "ativo", inicio: "2025-01-01", fim: null as string | null, prorrogacao_automatica: false, ...x });
const hoje = "2026-12-22";

test("contrato em vigor", () => {
  assert.equal(emVigor(c(), hoje), true);
  assert.equal(emVigor(c({ status: "em_desocupacao" }), hoje), true);
  assert.equal(emVigor(c({ status: "minuta" }), hoje), false);
  assert.equal(emVigor(c({ status: "encerrado" }), hoje), false);
  assert.equal(emVigor(c({ inicio: "2027-01-01" }), hoje), false);
  assert.equal(emVigor(c({ fim: "2026-12-22" }), hoje), true);
  assert.equal(emVigor(c({ fim: "2026-12-21" }), hoje), false);
  assert.equal(emVigor(c({ fim: "2026-12-21", prorrogacao_automatica: true }), hoje), true);
});

test("a sala só fica alugada com contrato em vigor", () => {
  assert.equal(situacaoSala("vaga", [c()], hoje), "alugada");
  assert.equal(situacaoSala("alugada", [c({ status: "encerrado" })], hoje), "vaga");
  assert.equal(situacaoSala("alugada", [], hoje), "vaga");
  assert.equal(situacaoSala("temporada", [], hoje), "temporada");
});
