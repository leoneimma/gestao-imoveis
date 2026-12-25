import { test } from "node:test";
import assert from "node:assert/strict";
import { lerConfigImportacao } from "../src/lib/importar-config.ts";

const base = {
  imovel: { nome: "Edifício Primavera", tipo: "comercial", cep: "98801000", logradouro: "Rua das Flores", numero: "100", bairro: "Centro", municipio_nome: "Ijuí", uf: "RS" },
  proprietarios: [{ chave: "a", nome: "Proprietária A", percentual: 60 }, { chave: "b", nome: "Proprietário B", percentual: 40 }],
  salas: [{ codigo: "10", situacao: "alugada" }, { codigo: "20", situacao: "uso_proprietario", usuario: "a" }],
  locacoes: [{ chave: "Sala 10|FULANO", codigo: "10-2024", salas: ["10"], locador: "a", status: "ativo", inicio: "2024-01-01", prazo: 12, indices: ["IPCA"], criterio: "unico", locatarios: ["FULANO"] }],
};

test("configuração da importação completa", () => {
  const c = lerConfigImportacao(JSON.stringify(base));
  assert.equal(c.locacoes[0].codigo, "10-2024");
  assert.deepEqual(c.ignorar_locatarios, []);
});

test("configuração com erro é recusada com mensagem clara", () => {
  assert.throws(() => lerConfigImportacao("{"), /não é um \.json válido/);
  assert.throws(() => lerConfigImportacao(JSON.stringify({ ...base, locacoes: [{ ...base.locacoes[0], salas: ["99"] }] })), /sala que não está na lista: 99/);
  assert.throws(() => lerConfigImportacao(JSON.stringify({ ...base, locacoes: [{ ...base.locacoes[0], locador: "z" }] })), /proprietário que não está na lista: z/);
});
