"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirLancar } from "@/lib/auth";
import { txt, num } from "@/lib/form";
import { ratear, areaRateio } from "@/lib/rateio";
import { numero } from "@/lib/format";

function voltar(f: FormData, aviso: { erro?: string; ok?: string }): never {
  const q = new URLSearchParams();
  for (const k of ["ano", "classe"]) { const v = txt(f, `volta_${k}`); if (v) q.set(k, v); }
  if (aviso.erro) q.set("erro", aviso.erro);
  if (aviso.ok) q.set("ok", aviso.ok);
  redirect(`/despesas?${q}`);
}

/**
 * Nova despesa de um imóvel. A sala/apt, as salas/apts do rateio e quem pagou
 * precisam ser desse imóvel. Rateio:
 *  - "nenhum": fica só no imóvel (ou na sala/apt escolhida);
 *  - "area": dividido pela área entre as salas/apts marcadas (ou todas as salas/apts);
 *  - "proprietarios": dividido entre os proprietários pelo percentual de cada um.
 */
export async function salvarDespesa(f: FormData) {
  const { supabase } = await exigirLancar();
  const imovel_id = txt(f, "imovel_id");
  const dataDesp = txt(f, "data");
  const valor = num(f, "valor");
  const historico = txt(f, "historico");
  if (!imovel_id) voltar(f, { erro: "Escolha o imóvel no menu lateral antes de lançar a despesa." });
  if (!dataDesp || !historico) voltar(f, { erro: "Informe a data e o histórico da despesa." });
  if (!valor || valor <= 0) voltar(f, { erro: "Informe um valor maior que zero." });

  const [{ data: salas }, { data: donos }] = await Promise.all([
    supabase.from("unidade").select("id, codigo, area_total_m2, area_privativa_m2").eq("imovel_id", imovel_id),
    supabase.from("imovel_proprietario").select("proprietario_id, percentual").eq("imovel_id", imovel_id),
  ]);
  const daEdif = new Map((salas ?? []).map((u) => [u.id, u]));
  const unidade_id = txt(f, "unidade_id");
  if (unidade_id && !daEdif.has(unidade_id)) voltar(f, { erro: "A sala/apt escolhida não é deste imóvel." });
  const pagador_id = txt(f, "pagador_id");

  const modo = txt(f, "modo_rateio") ?? "nenhum";
  let rateio: { unidade_id: string; valor: number }[] = [];
  if (modo === "area") {
    // "Todas as salas": só as que têm área cadastrada (as outras não teriam parte).
    const marcadas = txt(f, "rateio_todas") ? (salas ?? []).filter((u) => areaRateio(u) > 0).map((u) => u.id) : f.getAll("rateio").map(String);
    if (marcadas.some((id) => !daEdif.has(id))) voltar(f, { erro: "Há sala/apt de outro imóvel no rateio." });
    const us = marcadas.map((id) => daEdif.get(id)!);
    if (us.length < 2) voltar(f, { erro: "Para ratear por área são precisas pelo menos duas salas/apts com área cadastrada." });
    const partes = ratear(valor, us.map(areaRateio));
    const semArea = us.filter((u) => areaRateio(u) <= 0).map((u) => u.codigo);
    if (semArea.length === us.length) voltar(f, { erro: "As salas/apts marcadas não têm área cadastrada. Cadastre as áreas em Imóveis e salas/apts." });
    if (semArea.length) voltar(f, { erro: `Sem área cadastrada: sala(s) ${semArea.join(", ")}. Cadastre a área ou desmarque essas salas/apts.` });
    rateio = us.map((u, i) => ({ unidade_id: u.id, valor: partes[i] }));
  } else if (modo === "proprietarios") {
    const soma = (donos ?? []).reduce((s, d) => s + Number(d.percentual), 0);
    if (!donos?.length) voltar(f, { erro: "Este imóvel não tem proprietários cadastrados. Cadastre-os em Imóveis e salas/apts." });
    if (Math.abs(soma - 100) > 0.01) voltar(f, { erro: `Os percentuais dos proprietários somam ${numero(soma, 3)}%, e não 100%. Corrija em Imóveis e salas/apts.` });
  }

  const { data: d, error } = await supabase.from("despesa").insert({
    imovel_id, unidade_id, data: dataDesp,
    competencia: `${(txt(f, "competencia") ?? dataDesp).slice(0, 7)}-01`,
    classe: txt(f, "classe")!,
    historico,
    fornecedor: txt(f, "fornecedor"),
    documento: txt(f, "documento"),
    valor,
    pagador_id,
    meio: txt(f, "meio") as "pix" | null,
    rateavel: modo === "proprietarios",
  }).select("id").single();
  if (error || !d) voltar(f, { erro: `Não foi possível salvar: ${error?.message ?? "erro desconhecido"}` });

  if (rateio.length) {
    const { error: e2 } = await supabase.from("despesa_rateio").insert(rateio.map((r) => ({ ...r, despesa_id: d.id })));
    if (e2) {
      await supabase.from("despesa").delete().eq("id", d.id);
      voltar(f, { erro: `Não foi possível gravar o rateio: ${e2.message}` });
    }
  }
  revalidatePath("/despesas");
  voltar(f, { ok: "Despesa registrada." });
}

export async function excluirDespesa(f: FormData) {
  const { supabase } = await exigirLancar();
  const { error } = await supabase.from("despesa").delete().eq("id", txt(f, "id")!);
  if (error) voltar(f, { erro: `Não foi possível excluir: ${error.message}` });
  revalidatePath("/despesas");
  voltar(f, { ok: "Despesa excluída." });
}
