import { test } from "node:test";
import assert from "node:assert/strict";
import { preencherModelo, camposDoModelo, gerarDocx } from "../src/lib/documento.ts";

test("preenche campos e blocos condicionais", () => {
  const m = "A {{nome}}.{{#fiador}}\nFiador: {{fiador}}{{/fiador}}{{^fiador}}\nSem fiador{{/fiador}}";
  assert.equal(preencherModelo(m, { nome: "X", fiador: "Y" }).texto, "A X.\nFiador: Y");
  assert.equal(preencherModelo(m, { nome: "X" }).texto, "A X.\nSem fiador");
  const r = preencherModelo("{{a}} {{b}}", { a: "1" });
  assert.deepEqual(r.faltando, ["b"]);
  assert.equal(r.texto, "1 [b]");
});

test("lista campos do modelo", () => {
  assert.deepEqual(camposDoModelo("{{a}} {{#b}}{{c}}{{/b}} {{a}}"), ["a", "b", "c"]);
});

test("gera um docx válido", async () => {
  const buf = await gerarDocx("# TÍTULO\n## SEÇÃO\nCLÁUSULA PRIMEIRA: texto\n\n___\n>> NOME");
  assert.equal(buf.subarray(0, 2).toString(), "PK");
});
