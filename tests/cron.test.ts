import { test } from "node:test";
import assert from "node:assert/strict";
import { autorizado, buscaCompleta, variaveisFaltando } from "../src/lib/cron.ts";

test("sem CRON_SECRET ninguém é autorizado", () => {
  assert.equal(autorizado("Bearer undefined", undefined), false);
  assert.equal(autorizado("Bearer ", ""), false);
  assert.equal(autorizado(null, "abc"), false);
  assert.equal(autorizado("Bearer errado", "abc"), false);
  assert.equal(autorizado("Bearer abc", "abc"), true);
});

test("aponta as variáveis que faltam", () => {
  assert.deepEqual(variaveisFaltando({ NEXT_PUBLIC_SUPABASE_URL: "x", CRON_SECRET: " " }), ["CRON_SECRET", "SUPABASE_SECRET_KEY"]);
  assert.deepEqual(variaveisFaltando({ NEXT_PUBLIC_SUPABASE_URL: "x", CRON_SECRET: "a", SUPABASE_SECRET_KEY: "b" }), []);
});

test("busca com erro ou vazia não conta como completa", () => {
  assert.equal(buscaCompleta({}), false);
  assert.equal(buscaCompleta({ IGPM: 17, IPCA: "erro: SGS 433: HTTP 500" }), false);
  assert.equal(buscaCompleta({ IGPM: 17, IPCA: 0 }), true);
});
