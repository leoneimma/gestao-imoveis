import { test } from "node:test";
import assert from "node:assert/strict";
import { montarCobranca, linkWhatsApp } from "../src/lib/mensagem.ts";

test("monta a mensagem de cobrança com total e vencimento", () => {
  const r = montarCobranca({
    modelo: "Olá, {{nome}}! {{unidade}} {{competencia}}\n{{itens}}\nTotal: {{total}} até {{vencimento}}",
    nome: "Ana",
    unidade: "Sala 10",
    itens: [
      { conta: "ALUGUEL", valor: 1500, competencia: "2027-01-01", vencimento: "2027-02-10" },
      { conta: "CONDOMINIO", valor: 200, competencia: "2027-01-01", vencimento: "2027-02-10" },
    ],
    nomesContas: { ALUGUEL: "Aluguel", CONDOMINIO: "Condomínio" },
  });
  assert.match(r.texto, /Olá, Ana! Sala 10 01\/2027/);
  assert.match(r.texto, /- Aluguel: R\$\s1\.500,00/);
  assert.match(r.texto, /10\/02\/2027/);
  assert.equal(r.total, 1700);
});

test("link do WhatsApp só com dígitos", () => {
  assert.equal(linkWhatsApp("+55 (55) 99999-0000", "a b"), "https://wa.me/5555999990000?text=a%20b");
});
