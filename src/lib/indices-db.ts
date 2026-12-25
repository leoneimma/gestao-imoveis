import type { SupabaseClient } from "@supabase/supabase-js";
import { buscarSerieSGS } from "./indices";
import type { SerieMensal } from "./reajuste";

export async function carregarSeries(supabase: SupabaseClient, desde: string): Promise<Record<string, SerieMensal>> {
  const out: Record<string, SerieMensal> = {};
  let from = 0;
  for (;;) {
    const { data } = await supabase.from("indice_valor").select("indice, competencia, variacao").gte("competencia", desde).range(from, from + 999);
    for (const r of data ?? []) (out[r.indice] ??= {})[r.competencia] = Number(r.variacao);
    if (!data || data.length < 1000) break;
    from += 1000;
  }
  return out;
}

/** Atualiza do SGS/BCB todos os índices com série cadastrada. */
export async function atualizarIndicesBCB(supabase: SupabaseClient, inicio: string) {
  const { data: indices } = await supabase.from("indice").select("codigo, serie_sgs").not("serie_sgs", "is", null);
  const fim = new Date().toISOString().slice(0, 10);
  const resumo: Record<string, number | string> = {};
  for (const i of indices ?? []) {
    try {
      const pontos = await buscarSerieSGS(i.serie_sgs as number, inicio, fim);
      const linhas = pontos.map((p) => ({ indice: i.codigo, competencia: p.competencia, variacao: p.variacao, fonte: `BCB-SGS ${i.serie_sgs}`, coletado_em: new Date().toISOString() }));
      if (linhas.length) {
        const { error } = await supabase.from("indice_valor").upsert(linhas, { onConflict: "indice,competencia" });
        if (error) throw new Error(error.message);
      }
      resumo[i.codigo] = linhas.length;
    } catch (e) {
      resumo[i.codigo] = `erro: ${(e as Error).message}`;
    }
  }
  return resumo;
}
