import { test } from "node:test";
import assert from "node:assert/strict";
import { variaveisContrato, qualificacao } from "../src/lib/contrato-vars.ts";
import { preencherModelo } from "../src/lib/documento.ts";

const base = {
  locador: { nome: "Locador Teste", documento: "12345678901", municipio_nome: "Santa Maria", uf: "RS" },
  locatario: { nome: "Locatária Teste", estado_civil: "solteira", profissao: "dentista" },
  locatarioFeminino: true,
  sala: "10", area: 50, andar: 1, imovelEndereco: "Rua X, 1, Centro, Cidade - RS",
  inicio: "2026-08-01", prazoMeses: 12, aluguel: 2000, diaVencimento: 10,
  multaAtraso: 5, jurosMes: 1, jurosCompostos: true, indices: ["IVAR", "IPCA", "INPC"], criterio: "maior" as const,
  mesReajuste: 1, multaRescisoria: 2, avisoPrevio: 30, foro: "Santo Ângelo/RS", cidade: "Santo Ângelo/RS", dataDocumento: "2026-08-04",
};

test("variáveis do contrato", () => {
  const v = variaveisContrato(base);
  assert.equal(v.fim_extenso, "31 de julho de 2027");
  assert.equal(v.aluguel_extenso, "dois mil reais");
  assert.equal(v.primeiro_vencimento, "10/09/2026");
  assert.equal(v.indices_texto, "IVAr/FGV, IPCA/IBGE ou INPC/IBGE");
  assert.equal(v.O_locatario, "A LOCATÁRIA");
  assert.equal(v.cidade_data, "Santo Ângelo/RS, 4 de agosto de 2026");
  assert.equal(v.mes_reajuste, "janeiro");
});

test("qualificação formata CPF", () => {
  assert.match(qualificacao(base.locador), /CPF 123\.456\.789-01/);
});

test("sem fiador o bloco de fiança some", () => {
  const v = variaveisContrato(base);
  const r = preencherModelo("A{{#fiador_qualificacao}}\n## FIANÇA {{fiador_nome}}{{/fiador_qualificacao}}\nB", v);
  assert.equal(r.texto, "A\nB");
});

test("vários locatários: nomes, qualificação e plural", () => {
  const v = variaveisContrato({ ...base, locatarioFeminino: false, outrosLocatarios: [{ nome: "Segundo Locatário", profissao: "médico" }] });
  assert.equal(v.locatario_nome, "LOCATÁRIA TESTE e SEGUNDO LOCATÁRIO");
  assert.equal(v.O_locatario, "Os LOCATÁRIOS");
  assert.equal(v.locatario_rotulo, "LOCATÁRIOS");
  assert.match(v.locatario_qualificacao, /^LOCATÁRIA TESTE, .*dentista; e SEGUNDO LOCATÁRIO, .*médico$|^LOCATÁRIA TESTE, .* e SEGUNDO LOCATÁRIO/);
});

test("empresa locatária qualificada com o representante", () => {
  const q = qualificacao({ tipo: "PJ", nome: "Odonto Ltda", documento: "12345678000190", representante: { cargo: "sócio-administrador", pessoa: { nome: "Ana Souza", documento: "52998224725", profissao: "dentista" } } });
  assert.match(q, /^ODONTO LTDA, inscrita no CNPJ sob o nº 12\.345\.678\/0001-90, neste ato representada por seu\(sua\) sócio-administrador, ANA SOUZA, .*CPF 529\.982\.247-25/);
});
