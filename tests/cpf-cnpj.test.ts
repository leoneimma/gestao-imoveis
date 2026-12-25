import { test } from "node:test";
import assert from "node:assert/strict";
import { cpfCnpj } from "../src/lib/format.ts";

test("CPF e CNPJ aparecem com a pontuação", () => {
  assert.equal(cpfCnpj("00000000000"), "000.000.000-00");
  assert.equal(cpfCnpj("000.000.000-00"), "000.000.000-00");
  assert.equal(cpfCnpj("12345678000199"), "12.345.678/0001-99");
  assert.equal(cpfCnpj(null), "");
});

test("a máscara acompanha a digitação sem deixar ponto sobrando", () => {
  assert.deepEqual(["123", "1234", "1234567", "1234567890"].map(cpfCnpj), ["123", "123.4", "123.456.7", "123.456.789-0"]);
  assert.equal(cpfCnpj("123."), "123");
});
