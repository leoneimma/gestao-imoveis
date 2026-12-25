"use server";
import { revalidatePath } from "next/cache";
import { exigirAdmin, exigirLancar } from "@/lib/auth";
import { txt, num, int } from "@/lib/form";

function atualizarTelas() {
  revalidatePath("/iptu");
  revalidatePath("/imoveis");
  revalidatePath("/contratos");
  revalidatePath("/lancamentos");
}

/** Grava o valor dos carnês do ano (um por matrícula) e refaz o rateio. */
export async function salvarCarnes(f: FormData) {
  const { supabase } = await exigirAdmin();
  const imovel_id = txt(f, "imovel_id")!;
  const ano = int(f, "ano")!;
  const { data: mats, error: e1 } = await supabase.from("matricula_iptu").select("id").eq("imovel_id", imovel_id);
  if (e1) throw new Error(e1.message);
  const linhas = (mats ?? [])
    .map((m) => ({ matricula_id: m.id, ano, valor_anual: num(f, `valor_${m.id}`) }))
    .filter((l): l is { matricula_id: string; ano: number; valor_anual: number } => l.valor_anual !== null && l.valor_anual > 0);
  if (!linhas.length) throw new Error("Informe o valor de pelo menos um carnê.");
  const { error } = await supabase.from("iptu_anual").upsert(linhas, { onConflict: "matricula_id,ano" });
  if (error) throw new Error(error.message);
  const r = await supabase.rpc("ratear_iptu", { p_imovel: imovel_id, p_ano: ano });
  if (r.error) throw new Error(r.error.message);
  atualizarTelas();
}

/** Refaz o rateio do ano (com os carnês do ano ou, se ainda não houver, os do último ano). */
export async function recalcularRateio(f: FormData) {
  const { supabase } = await exigirLancar();
  const r = await supabase.rpc("ratear_iptu", { p_imovel: txt(f, "imovel_id")!, p_ano: int(f, "ano")! });
  if (r.error) throw new Error(r.error.message);
  atualizarTelas();
}

/** Registra quanto um proprietário pagou dos carnês do ano (vira despesa da classe IPTU). */
export async function registrarPagamentoCarne(f: FormData) {
  const { supabase } = await exigirLancar();
  const ano = int(f, "ano")!;
  const dataPag = txt(f, "data")!;
  const { error } = await supabase.from("despesa").insert({
    imovel_id: txt(f, "imovel_id")!,
    data: dataPag,
    competencia: `${ano}-01-01`,
    classe: "IPTU",
    historico: txt(f, "historico") ?? `IPTU ${ano}`,
    valor: num(f, "valor")!,
    pagador_id: txt(f, "pagador_id")!,
    meio: (txt(f, "meio") ?? "boleto") as "boleto",
  });
  if (error) throw new Error(error.message);
  revalidatePath("/iptu");
  revalidatePath("/despesas");
}

/** Registra a quitação (total ou parcial) do saldo do ano entre os proprietários. */
export async function registrarAcerto(f: FormData) {
  const { supabase } = await exigirLancar();
  const { error } = await supabase.from("acerto_proprietario").insert({
    imovel_id: txt(f, "imovel_id")!,
    ano: int(f, "ano")!,
    conta: "IPTU",
    de_proprietario_id: txt(f, "de")!,
    para_proprietario_id: txt(f, "para")!,
    valor: num(f, "valor")!,
    data: txt(f, "data")!,
    observacao: txt(f, "observacao"),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/iptu");
}

export async function excluirAcerto(f: FormData) {
  const { supabase } = await exigirLancar();
  const { error } = await supabase.from("acerto_proprietario").delete().eq("id", txt(f, "id")!);
  if (error) throw new Error(error.message);
  revalidatePath("/iptu");
}
