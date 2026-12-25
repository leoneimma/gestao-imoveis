import type { SupabaseClient } from "@supabase/supabase-js";
import { VIGENCIA, contratosDaSala, situacaoSala } from "./ocupacao";

/** Listas usadas nos formulários de contrato. */
export async function opcoesContrato(supabase: SupabaseClient) {
  const [im, pr, pe, ind, un] = await Promise.all([
    supabase.from("imovel").select("id, nome").order("nome"),
    supabase.from("proprietario").select("id, pessoa:pessoa_id(nome)"),
    supabase.from("pessoa").select("id, nome").eq("ativo", true).order("nome"),
    supabase.from("indice").select("codigo, nome").order("codigo"),
    supabase.from("unidade").select(`id, codigo, situacao, imovel_id, contrato_unidade(contrato:contrato_id(${VIGENCIA}))`).order("codigo"),
  ]);
  return {
    imoveis: im.data ?? [],
    proprietarios: (pr.data ?? []).map((p) => ({ id: p.id as string, nome: (p.pessoa as unknown as { nome: string }).nome })),
    pessoas: pe.data ?? [],
    indices: ind.data ?? [],
    unidades: (un.data ?? []).map((u) => ({ id: u.id as string, codigo: u.codigo as string, imovel_id: u.imovel_id as string, situacao: situacaoSala(u.situacao, contratosDaSala(u.contrato_unidade)) })),
  };
}
