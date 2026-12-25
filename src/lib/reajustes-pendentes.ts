import { nomesLocatarios } from "@/lib/format";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calcularReajuste, datasBase, type ResultadoReajuste } from "./reajuste";
import { carregarSeries } from "./indices-db";

export type Pendente = ResultadoReajuste & { dataBase: string };
export type ContratoReajuste = {
  id: string; codigo: string | null; inicio: string; indices: string[]; criterio: "maior" | "media" | "unico";
  salas: string; locatario: string; edificacao: string; valorAtual: number; pendentes: Pendente[];
};

/**
 * Para cada contrato ativo, lista as datas-base ainda não tratadas (sem reajuste
 * registrado) e calcula em cadeia: cada reajuste parte do valor do anterior.
 */
export async function reajustesPendentes(supabase: SupabaseClient, ate: string, imovelId?: string): Promise<ContratoReajuste[]> {
  let q = supabase.from("contrato").select(`id, codigo, inicio, indices, criterio_reajuste,
    mes_base_reajuste, periodicidade_reajuste_meses, reajuste_negativo,
    contrato_valor(conta, valor, vigencia_inicio, vigencia_fim, motivo), reajuste(data_base),
    contrato_unidade(unidade:unidade_id(codigo)), contrato_parte(papel, principal, pessoa:pessoa_id(nome)), imovel:imovel_id(nome)`)
    .in("status", ["ativo", "em_desocupacao"]).order("codigo");
  if (imovelId) q = q.eq("imovel_id", imovelId);
  const { data: contratos } = await q;
  const series = await carregarSeries(supabase, "2015-01-01");
  const hoje = new Date().toISOString().slice(0, 10);

  return (contratos ?? []).map((c) => {
    const valores = (c.contrato_valor as { conta: string; valor: number; vigencia_inicio: string; vigencia_fim: string | null; motivo: string }[])
      .filter((v) => v.conta === "ALUGUEL" && v.motivo !== "desconto")
      .sort((a, b) => b.vigencia_inicio.localeCompare(a.vigencia_inicio));
    const atual = valores.find((v) => v.vigencia_inicio <= hoje) ?? valores[0];
    const feitos = (c.reajuste as { data_base: string }[]).map((r) => r.data_base);
    const ultimoFeito = [...feitos, ...valores.filter((v) => v.motivo === "reajuste").map((v) => v.vigencia_inicio.slice(0, 8) + "01")]
      .sort().pop() ?? "0000-00-00";
    const bases = datasBase(c.inicio, c.mes_base_reajuste, ate, c.periodicidade_reajuste_meses)
      .filter((b) => b > ultimoFeito && !feitos.includes(b));
    let valor = Number(atual?.valor ?? 0);
    const pendentes: Pendente[] = bases.map((dataBase) => {
      const r = calcularReajuste({
        dataBase, valorAnterior: valor, indices: c.indices, series,
        criterio: c.criterio_reajuste, permitirNegativo: c.reajuste_negativo,
        meses: c.periodicidade_reajuste_meses,
      });
      valor = r.valorNovo;
      return { ...r, dataBase };
    });
    return {
      id: c.id, codigo: c.codigo, inicio: c.inicio, indices: c.indices, criterio: c.criterio_reajuste,
      salas: (c.contrato_unidade as unknown as { unidade: { codigo: string } }[]).map((u) => u.unidade.codigo).join(", "),
      locatario: nomesLocatarios(c.contrato_parte as unknown as { papel: string; principal: boolean; pessoa: { nome: string } }[]),
      edificacao: (c.imovel as unknown as { nome: string } | null)?.nome ?? "",
      valorAtual: Number(atual?.valor ?? 0),
      pendentes,
    };
  });
}
