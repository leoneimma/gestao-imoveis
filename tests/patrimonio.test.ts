import { test } from "node:test";
import assert from "node:assert/strict";
import { acharRegistro, lerFracao, mostrarFracao, numeroRegistro, registroDoArquivo, somaInteiro, valorAto } from "../src/lib/patrimonio.ts";

test("número do registro a partir do nome do arquivo", () => {
  assert.deepEqual(registroDoArquivo("Mat 12.345 - Rua das Flores 10 (OCR).pdf"), { numero: "12345", tipo: "matricula" });
  assert.deepEqual(registroDoArquivo("Transcricao 70.001 - Sitio gleba A e escritura (OCR).pdf"), { numero: "70001", tipo: "transcricao" });
  assert.deepEqual(registroDoArquivo("Terceiros 1.234 - Rua Azul 1003 (OCR).pdf"), { numero: "1234", tipo: null });
  assert.deepEqual(registroDoArquivo("matricula_12345.pdf"), { numero: "12345", tipo: "matricula" });
  assert.equal(registroDoArquivo("escritura.pdf"), null);
});

test("arquivo só casa quando o registro é único", () => {
  const rs = [{ id: "a", numero: "12345", tipo: "matricula" }, { id: "b", numero: "12345", tipo: "transcricao" }, { id: "c", numero: "1234", tipo: "matricula" }];
  assert.equal(acharRegistro("Mat 12.345.pdf", rs)?.id, "a");
  assert.equal(acharRegistro("12.345.pdf", rs), null);
  assert.equal(acharRegistro("Terceiros 1.234 - Rua Azul 1003.pdf", rs)?.id, "c");
  assert.equal(acharRegistro("Mat 99.999.pdf", rs), null);
});

test("frações exatas", () => {
  assert.deepEqual(lerFracao("1/3"), { num: 1, den: 3 });
  assert.deepEqual(lerFracao("65%"), { num: 13, den: 20 });
  assert.deepEqual(lerFracao("80,18"), { num: 4009, den: 5000 });
  assert.deepEqual(lerFracao("100"), { num: 1, den: 1 });
  for (const s of ["0", "3/2", "101", "abc", "", "1/0"]) assert.equal(lerFracao(s), null, s);
  assert.equal(mostrarFracao(1, 3), "1/3 (33,33%)");
  assert.equal(mostrarFracao(13, 20), "65%");
  assert.equal(mostrarFracao(1, 8), "12,5%");
  assert.equal(mostrarFracao(991, 10000), "9,91%");
});

test("soma das frações é conferida sem arredondar", () => {
  const f = (n: number, d: number) => ({ fracao_num: n, fracao_den: d });
  assert.ok(somaInteiro([f(1, 3), f(1, 3), f(1, 3)]));
  assert.ok(somaInteiro([f(8018, 10000), f(991, 10000), f(991, 10000)]));
  assert.ok(!somaInteiro([f(333, 1000), f(333, 1000), f(333, 1000)]));
  assert.ok(!somaInteiro([]));
});

test("número e valor da época", () => {
  assert.equal(numeroRegistro("12345"), "12.345");
  assert.equal(numeroRegistro("100"), "100");
  assert.equal(valorAto(450000, "Cr$"), "Cr$ 450.000,00");
  assert.equal(valorAto(null), "");
});
