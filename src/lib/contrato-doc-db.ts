import type { SupabaseClient } from "@supabase/supabase-js";
import { variaveisContrato, type PessoaDoc } from "./contrato-vars.ts";
import { moeda, pct, competencia } from "./format.ts";
import { moedaExtenso } from "./extenso.ts";
import { NOME_INDICE } from "./contrato-vars.ts";

const PESSOA = "id, tipo, nome, documento, rg, nacionalidade, profissao, estado_civil, email, whatsapp, logradouro, numero, complemento, bairro, cep, municipio_nome, uf";

/** Monta as variáveis de documento de um contrato cadastrado. */
export async function variaveisDoContrato(supabase: SupabaseClient, contratoId: string) {
  const { data: c } = await supabase.from("contrato").select(`*,
    imovel:imovel_id(nome, logradouro, numero, bairro, cep, municipio_nome, uf),
    locador:locador_id(pessoa:pessoa_id(${PESSOA}), conta:conta_padrao_id(banco, agencia, conta, chave_pix)),
    conta_recebimento:conta_recebimento_id(banco, agencia, conta, chave_pix),
    contrato_unidade(unidade:unidade_id(codigo, andar, area_total_m2, area_privativa_m2)),
    contrato_parte(papel, principal, pessoa:pessoa_id(${PESSOA})),
    contrato_valor(conta, valor, vigencia_inicio, vigencia_fim, motivo, observacao),
    garantia(tipo, valor, descricao),
    reajuste(*)`).eq("id", contratoId).single();
  if (!c) throw new Error("Contrato não encontrado");

  const partes = c.contrato_parte as unknown as { papel: string; principal: boolean; pessoa: PessoaDoc & { id: string } }[];
  // Empresas (PJ) recebem o seu representante principal para a qualificação.
  const locadorPessoa = (c.locador as unknown as { pessoa: PessoaDoc & { id: string } }).pessoa;
  const pjs = [...partes.map((p) => p.pessoa), locadorPessoa].filter((p) => p?.tipo === "PJ");
  if (pjs.length) {
    const { data: reps } = await supabase.from("pessoa_representante")
      .select(`empresa_id, cargo, principal, representante:representante_id(${PESSOA})`).in("empresa_id", pjs.map((p) => p.id));
    for (const pj of pjs) {
      const r = ((reps ?? []) as unknown as { empresa_id: string; cargo: string | null; principal: boolean; representante: PessoaDoc }[])
        .filter((x) => x.empresa_id === pj.id).sort((a, b) => Number(b.principal) - Number(a.principal))[0];
      if (r) pj.representante = { pessoa: r.representante, cargo: r.cargo };
    }
  }
  const locatarios = partes.filter((p) => p.papel === "locatario").sort((a, b) => Number(b.principal) - Number(a.principal)).map((p) => p.pessoa);
  const locatario = locatarios[0];
  const fiador = partes.find((p) => p.papel === "fiador")?.pessoa ?? null;
  const locador = (c.locador as unknown as { pessoa: PessoaDoc; conta: { banco: string; agencia: string; conta: string; chave_pix: string } | null });
  const conta = (c.conta_recebimento as unknown as typeof locador.conta) ?? locador.conta;
  const unidades = (c.contrato_unidade as unknown as { unidade: { codigo: string; andar: number; area_total_m2: number; area_privativa_m2: number } }[]).map((u) => u.unidade)
    .sort((a, b) => a.codigo.localeCompare(b.codigo));
  const im = c.imovel as unknown as { logradouro: string; numero: string; bairro: string; cep: string; municipio_nome: string; uf: string };
  const valores = c.contrato_valor as { conta: string; valor: number; vigencia_inicio: string; motivo: string }[];
  const aluguel = valores.filter((v) => v.conta === "ALUGUEL" && v.motivo !== "desconto").sort((a, b) => b.vigencia_inicio.localeCompare(a.vigencia_inicio))[0]?.valor ?? 0;
  const garantias = c.garantia as { tipo: string; valor: number; descricao: string }[];
  const cidade = im?.municipio_nome ? `${im.municipio_nome}/${im.uf}` : "";
  const endereco = [im?.logradouro && `${im.logradouro}, ${im.numero ?? ""}`.trim(), im?.bairro, im?.municipio_nome && `${im.municipio_nome} - ${im.uf}`, im?.cep && `CEP ${im.cep.slice(0, 5)}-${im.cep.slice(5)}`].filter(Boolean).join(", ");
  const area = unidades.reduce((s, u) => s + Number(u.area_total_m2 ?? u.area_privativa_m2 ?? 0), 0);

  const vars = variaveisContrato({
    locador: locador.pessoa,
    locatario: locatario ?? { nome: "" },
    outrosLocatarios: locatarios.slice(1),
    fiador,
    fiadorGarantia: garantias.find((g) => g.tipo === "imovel")?.descricao ?? null,
    caucao: garantias.find((g) => g.tipo === "caucao")?.valor ?? null,
    sala: unidades.map((u) => u.codigo).join(" e "),
    area: area ? Math.round(area * 100) / 100 : null,
    andar: unidades[0]?.andar ?? null,
    imovelEndereco: endereco,
    inicio: c.inicio,
    prazoMeses: c.prazo_meses ?? 12,
    fim: c.fim,
    aluguel: Number(aluguel),
    diaVencimento: c.dia_vencimento,
    dadosBancarios: conta ? `${conta.banco}${conta.agencia ? `, agência ${conta.agencia}` : ""}${conta.conta ? `, c/c ${conta.conta}` : ""}${conta.chave_pix ? ` ou PIX ${conta.chave_pix}` : ""}` : "",
    contatoWhatsapp: locador.pessoa.whatsapp,
    contatoEmail: locador.pessoa.email,
    multaAtraso: Number(c.multa_atraso_pct),
    jurosMes: Number(c.juros_mes_pct),
    jurosCompostos: c.juros_compostos,
    indices: c.indices,
    criterio: c.criterio_reajuste,
    mesReajuste: c.mes_base_reajuste ?? Number(c.inicio.slice(5, 7)),
    multaRescisoria: Number(c.multa_rescisoria_alugueis ?? 2),
    avisoPrevio: c.aviso_previo_dias ?? 30,
    foro: cidade,
    cidade,
    dataDocumento: new Date().toISOString().slice(0, 10),
  });

  // Último reajuste (para a notificação)
  const r = (c.reajuste as { data_base: string; janela_inicio: string; janela_fim: string; indice_aplicado: string; percentual: number; valor_anterior: number; valor_novo: number; aplicado_em: string | null }[])
    .sort((a, b) => b.data_base.localeCompare(a.data_base))[0];
  if (r) {
    Object.assign(vars, {
      reajuste_data_base: competencia(r.data_base),
      reajuste_indice: NOME_INDICE[r.indice_aplicado] ?? r.indice_aplicado,
      reajuste_percentual: pct(r.percentual, 2),
      reajuste_janela: `${competencia(r.janela_inicio)} a ${competencia(r.janela_fim)}`,
      reajuste_valor_anterior: moeda(r.valor_anterior),
      reajuste_valor_novo: moeda(r.valor_novo),
      reajuste_valor_novo_extenso: moedaExtenso(Number(r.valor_novo)),
      reajuste_aplicar_em: competencia(r.aplicado_em ?? r.data_base),
    });
  }
  return { contrato: c, vars };
}
