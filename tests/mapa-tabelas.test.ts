import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// Lê as migrações em ordem e confere se o mapa da tela Ajuda tem as mesmas tabelas.
test("o mapa das tabelas acompanha as migrações", () => {
  const pasta = new URL("../supabase/migrations/", import.meta.url);
  const banco = new Set<string>();
  for (const arquivo of readdirSync(pasta).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = readFileSync(new URL(arquivo, pasta), "utf8").replace(/--.*$/gm, "");
    const comando = /\b(create|drop) table (?:if (?:not )?exists )?(?:public\.)?([a-z_]+)|\balter table (?:if exists )?(?:public\.)?([a-z_]+) rename to ([a-z_]+)/gi;
    for (const [, acao, tabela, antiga, nova] of sql.matchAll(comando)) {
      if (antiga) { banco.delete(antiga); banco.add(nova); }
      else if (acao.toLowerCase() === "create") banco.add(tabela);
      else banco.delete(tabela);
    }
  }
  const fonte = readFileSync(new URL("../src/components/MapaTabelas.tsx", import.meta.url), "utf8");
  const mapa = [...fonte.matchAll(/^\s*\{ id: "([a-z_]+)", nome:/gm)].map((m) => m[1]);
  assert.deepEqual(mapa.sort(), [...banco].sort());
});
