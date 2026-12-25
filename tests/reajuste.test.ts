import { test } from "node:test";
import assert from "node:assert/strict";
import { janela, acumulado, calcularReajuste, datasBase, encargosAtraso } from "../src/lib/reajuste.ts";

test("janela são os 12 meses anteriores ao mês da data-base", () => {
  const j = janela("2026-02-01");
  assert.equal(j.length, 12);
  assert.equal(j[0], "2025-02-01");
  assert.equal(j[11], "2026-01-01");
});

test("acumulado compõe as variações mensais", () => {
  const meses = janela("2026-02-01");
  const serie = Object.fromEntries(meses.map((m) => [m, 1]));
  const r = acumulado(serie, meses);
  assert.equal(r.valor, 12.6825); // 1,01^12 - 1
});

test("acumulado aponta meses faltando", () => {
  const meses = janela("2026-02-01");
  const r = acumulado({ [meses[0]]: 1 }, meses);
  assert.equal(r.valor, null);
  assert.equal(r.faltando.length, 11);
});

test("usa o maior índice e não reduz com deflação", () => {
  const meses = janela("2026-05-01");
  const s = (v: number) => Object.fromEntries(meses.map((m) => [m, v]));
  const r = calcularReajuste({
    dataBase: "2026-05-01",
    valorAnterior: 1600,
    indices: ["IGPM", "IPCA"],
    series: { IGPM: s(-0.2), IPCA: s(0.4) },
  });
  assert.equal(r.indiceAplicado, "IPCA");
  assert.equal(r.valorNovo, Math.round(1600 * (1 + r.percentual / 100) * 100) / 100);
  const neg = calcularReajuste({
    dataBase: "2026-05-01", valorAnterior: 1600, indices: ["IGPM"], series: { IGPM: s(-0.2) },
  });
  assert.equal(neg.percentual, 0);
  assert.equal(neg.valorNovo, 1600);
});

test("critério média", () => {
  const meses = janela("2026-01-01");
  const s = (v: number) => Object.fromEntries(meses.map((m) => [m, v]));
  const r = calcularReajuste({
    dataBase: "2026-01-01", valorAnterior: 1000, indices: ["A", "B"],
    series: { A: s(0), B: s(1) }, criterio: "media",
  });
  assert.equal(r.percentual, Math.round((12.6825 / 2) * 1e4) / 1e4);
});

test("datas-base anuais a partir do início", () => {
  assert.deepEqual(datasBase("2024-02-20", null, "2026-12-01"), ["2025-02-01", "2026-02-01"]);
  assert.deepEqual(datasBase("2024-01-15", 1, "2026-12-01"), ["2025-01-01", "2026-01-01"]);
  assert.deepEqual(datasBase("2018-08-15", 8, "2020-08-01"), ["2019-08-01", "2020-08-01"]);
});

test("encargos de atraso: multa 5% e juros 1% a.m. compostos", () => {
  const r = encargosAtraso({
    valor: 1000, vencimento: "2026-01-10", dataCalculo: "2026-02-09",
    multaPct: 5, jurosMesPct: 1, compostos: true,
  });
  assert.equal(r.dias, 30);
  assert.equal(r.multa, 50);
  assert.equal(r.juros, 10);
  assert.equal(r.total, 1060);
});
