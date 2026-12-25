import { test } from "node:test";
import assert from "node:assert/strict";
import { identificarPessoa } from "../src/lib/colar-pessoa.ts";

test("qualificação de contrato (PF)", () => {
  const { dados: d } = identificarPessoa(
    "JULIANA SILVA DE OLIVEIRA, brasileira, solteira, cirurgiã-dentista, inscrita no CPF sob o nº 529.982.247-25, RG nº 1098765432 SSP/RS, residente e domiciliada na Rua das Acácias, nº 1234, apto 302, bairro Centro, Santo Ângelo/RS, CEP 98801-630, e-mail juliana@exemplo.com, telefone (55) 99123-4567",
  );
  assert.equal(d.nome, "Juliana Silva de Oliveira");
  assert.equal(d.nome_curto, "Juliana");
  assert.equal(d.tipo, "PF");
  assert.equal(d.documento, "52998224725");
  assert.equal(d.rg, "1098765432 SSP/RS");
  assert.equal(d.nacionalidade, "brasileira");
  assert.equal(d.estado_civil, "solteira");
  assert.equal(d.profissao, "cirurgiã-dentista");
  assert.equal(d.logradouro, "Rua das Acácias");
  assert.equal(d.numero, "1234");
  assert.equal(d.complemento, "apto 302");
  assert.equal(d.bairro, "Centro");
  assert.equal(d.municipio_nome, "Santo Ângelo");
  assert.equal(d.uf, "RS");
  assert.equal(d.cep, "98801630");
  assert.equal(d.email, "juliana@exemplo.com");
  assert.equal(d.whatsapp, "55991234567");
});

test("empresa (PJ)", () => {
  const { dados: d } = identificarPessoa(
    "ODONTO SAÚDE LTDA, pessoa jurídica de direito privado, inscrita no CNPJ sob o nº 12.345.678/0001-90, com sede na Av. Brasil, 500, sala 3, Centro, Santo Ângelo - RS, CEP 98801-000",
  );
  assert.equal(d.tipo, "PJ");
  assert.equal(d.documento, "12345678000190");
  assert.equal(d.nome, "Odonto Saúde Ltda");
  assert.equal(d.logradouro, "Avenida Brasil");
  assert.equal(d.numero, "500");
  assert.equal(d.complemento, "sala 3");
  assert.equal(d.municipio_nome, "Santo Ângelo");
  assert.equal(d.cep, "98801000");
});

test("ficha com rótulos", () => {
  const { dados: d } = identificarPessoa("Nome: João Pedro Santos\nCPF: 529.982.247-25\nProfissão: advogado\nEstado civil: casado\nEndereço: Rua das Flores, 100\nBairro: Centro\nCidade: Santo Ângelo\nUF: RS\nCelular: 55 99999-8888\nE-mail: joao@ex.com");
  assert.equal(d.nome, "João Pedro Santos");
  assert.equal(d.documento, "52998224725");
  assert.equal(d.profissao, "advogado");
  assert.equal(d.estado_civil, "casado");
  assert.equal(d.logradouro, "Rua das Flores");
  assert.equal(d.numero, "100");
  assert.equal(d.bairro, "Centro");
  assert.equal(d.municipio_nome, "Santo Ângelo");
  assert.equal(d.whatsapp, "55999998888");
  assert.equal(d.email, "joao@ex.com");
});

test("rótulo com qualificação na mesma linha e RG por extenso", () => {
  const { dados: d } = identificarPessoa("LOCATÁRIA: MARIA CLARA BECKER, brasileira, casada, empresária,\nportadora da cédula de identidade RG nº 5.123.456-7, inscrita no CPF/MF sob o\nnº 529.982.247-25, residente na Avenida Getúlio Vargas, 1500, Bairro Centro, nesta cidade de Santo Ângelo, RS.");
  assert.equal(d.nome, "Maria Clara Becker");
  assert.equal(d.rg, "5.123.456-7");
  assert.equal(d.profissao, "empresária");
  assert.equal(d.estado_civil, "casada");
  assert.equal(d.logradouro, "Avenida Getúlio Vargas");
  assert.equal(d.municipio_nome, "Santo Ângelo");
});

test("texto separado por traços, com dois telefones", () => {
  const { dados: d } = identificarPessoa("Carlos Eduardo Lima - médico - divorciado - CPF 52998224725 - Travessa das Flores 45 casa 2 - Ijuí/RS 98700-000 (55) 3312-4455 / 55 98111-2233 carlos.lima@gmail.com");
  assert.equal(d.nome, "Carlos Eduardo Lima");
  assert.equal(d.profissao, "médico");
  assert.equal(d.whatsapp, "55981112233");
  assert.equal(d.telefone, "5533124455");
  assert.equal(d.complemento, "casa 2");
  assert.equal(d.municipio_nome, "Ijuí");
});

test("filiação na qualificação e em ficha", () => {
  const f = (t: string) => { const { dados: d } = identificarPessoa(t); return [d.nome, d.filiacao_1, d.filiacao_2, d.profissao]; };
  assert.deepEqual(f("PEDRO LIMA COSTA, brasileiro, solteiro, dentista, filho de ANA LIMA e de JOSÉ DA COSTA E SILVA, CPF 529.982.247-25"), ["Pedro Lima Costa", "Ana Lima", "José da Costa e Silva", "dentista"]);
  assert.deepEqual(f("Pedro Lima Costa, filho de Ana Lima e José Costa, dentista"), ["Pedro Lima Costa", "Ana Lima", "José Costa", "dentista"]);
  assert.deepEqual(f("Nome: Pedro Lima Costa\nFiliação: Ana Costa e Silva"), ["Pedro Lima Costa", "Ana Costa e Silva", undefined, undefined]);
  assert.deepEqual(f("Nome: Pedro Lima Costa\nPai: José Costa\nMãe: Ana Lima"), ["Pedro Lima Costa", "Ana Lima", "José Costa", undefined]);
});
