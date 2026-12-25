"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirLancar, exigirAdmin } from "@/lib/auth";
import { txt, num } from "@/lib/form";

/** Volta para a tela de lançamentos, mantendo os filtros, com um aviso. */
function voltar(f: FormData, aviso: { erro?: string; ok?: string }): never {
  const q = new URLSearchParams(txt(f, "volta") ?? "");
  q.delete("erro"); q.delete("ok");
  if (aviso.erro) q.set("erro", aviso.erro);
  if (aviso.ok) q.set("ok", aviso.ok);
  redirect(`/lancamentos?${q}`);
}

export async function gerarMes(f: FormData) {
  const { supabase } = await exigirLancar();
  const comp = txt(f, "competencia")!;
  const { error } = await supabase.rpc("gerar_lancamentos", { p_competencia: comp });
  if (error) throw new Error(error.message);
  revalidatePath("/lancamentos");
}

export async function novoLancamento(f: FormData) {
  const { supabase } = await exigirLancar();
  const contrato_id = txt(f, "contrato_id");
  let beneficiario_id = txt(f, "beneficiario_id");
  let unidade_id = txt(f, "unidade_id");
  if (contrato_id && (!beneficiario_id || !unidade_id)) {
    const { data: c } = await supabase.from("contrato").select("beneficiario_id, contrato_unidade(unidade_id)").eq("id", contrato_id).single();
    beneficiario_id ??= c?.beneficiario_id ?? null;
    unidade_id ??= (c?.contrato_unidade as { unidade_id: string }[] | undefined)?.[0]?.unidade_id ?? null;
  }
  const comp = txt(f, "competencia")!; // AAAA-MM
  const { error } = await supabase.from("lancamento").insert({
    contrato_id, unidade_id, beneficiario_id,
    competencia: `${comp.slice(0, 7)}-01`,
    conta: txt(f, "conta")!,
    descricao: txt(f, "descricao"),
    valor: num(f, "valor")!,
    vencimento: txt(f, "vencimento")!,
    status: (txt(f, "status") ?? "aberto") as "aberto",
    origem: "manual",
  });
  if (error) redirect(`/lancamentos?erro=${encodeURIComponent("Não foi possível lançar: " + error.message)}`);
  revalidatePath("/lancamentos");
  redirect(`/lancamentos?comp=${comp.slice(0, 7)}&ok=${encodeURIComponent("Lançamento avulso registrado.")}`);
}

/**
 * Registra um pagamento e o distribui entre os lançamentos marcados, na ordem
 * de vencimento, até esgotar o valor. A taxa retida (imobiliária) conta como
 * quitação e vira despesa do contrato.
 */
export async function registrarPagamento(f: FormData) {
  const { supabase } = await exigirLancar();
  const ids = f.getAll("lanc").map(String);
  if (!ids.length) voltar(f, { erro: "Marque na tabela os lançamentos que foram pagos e tente de novo." });
  const data = txt(f, "data");
  if (!data) voltar(f, { erro: "Informe a data do pagamento." });
  const retido = num(f, "valor_retido") ?? 0;
  const { data: lancs } = await supabase.from("vw_lancamento_saldo").select("id, saldo, vencimento, contrato_id, unidade_id, responsavel_id, competencia")
    .in("id", ids).order("vencimento");
  if (!lancs?.length) voltar(f, { erro: "Lançamentos não encontrados." });
  // Sem valor informado: quita o saldo de tudo o que foi marcado.
  const saldoMarcado = Math.round(lancs.reduce((s, l) => s + Math.max(0, Number(l.saldo)), 0) * 100) / 100;
  const valor = num(f, "valor") || saldoMarcado;
  if (!(valor > 0)) voltar(f, { erro: "Os lançamentos marcados já estão quitados." });

  const { data: pg, error } = await supabase.from("pagamento").insert({
    pagador_id: lancs[0].responsavel_id,
    data,
    valor,
    valor_retido: retido,
    meio: (txt(f, "meio") ?? "pix") as "pix",
    conta_destino_id: txt(f, "conta_destino_id"),
    observacao: txt(f, "observacao"),
  }).select("id").single();
  if (error || !pg) voltar(f, { erro: `Não foi possível registrar: ${error?.message ?? "erro desconhecido"}` });

  let resta = valor;
  const alocs: { pagamento_id: string; lancamento_id: string; valor: number }[] = [];
  for (const l of lancs) {
    if (resta <= 0) break;
    const v = Math.min(resta, Number(l.saldo));
    if (v > 0) alocs.push({ pagamento_id: pg.id, lancamento_id: l.id, valor: Math.round(v * 100) / 100 });
    resta = Math.round((resta - v) * 100) / 100;
  }
  if (alocs.length) {
    const r = await supabase.from("pagamento_alocacao").insert(alocs);
    if (r.error) voltar(f, { erro: `Pagamento gravado, mas a distribuição falhou: ${r.error.message}` });
  }
  if (retido > 0 && lancs[0].contrato_id) {
    const { data: c } = await supabase.from("contrato").select("imovel_id, beneficiario_id").eq("id", lancs[0].contrato_id).single();
    await supabase.from("despesa").insert({
      imovel_id: c!.imovel_id, contrato_id: lancs[0].contrato_id, unidade_id: lancs[0].unidade_id,
      data, competencia: lancs[0].competencia, classe: "TAXA_ADM",
      historico: "Taxa de administração retida pela imobiliária", valor: retido,
      pagador_id: c!.beneficiario_id, meio: "imobiliaria", pagamento_id: pg.id,
    });
  }
  revalidatePath("/lancamentos");
  revalidatePath("/");
  const fmt = valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  voltar(f, { ok: `Pagamento de ${fmt} registrado em ${alocs.length} lançamento(s).${resta > 0 ? ` Sobraram ${resta.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} sem lançamento para quitar.` : ""}` });
}

export async function alterarStatus(f: FormData) {
  const { supabase } = await exigirLancar();
  const status = txt(f, "status") as "aberto" | "isento" | "cancelado";
  const ids = f.getAll("lanc").map(String);
  if (!ids.length) voltar(f, { erro: "Marque na tabela os lançamentos que quer alterar." });
  const { error } = await supabase.from("lancamento").update({ status }).in("id", ids);
  if (error) voltar(f, { erro: error.message });
  revalidatePath("/lancamentos");
}

/** Desfaz um pagamento: apaga o pagamento, sua distribuição e a taxa retida vinculada. Os lançamentos voltam a ficar em aberto. */
export async function desfazerPagamento(f: FormData) {
  const { supabase } = await exigirAdmin();
  const id = txt(f, "pagamento_id");
  if (!id) voltar(f, { erro: "Pagamento não informado." });
  await supabase.from("despesa").delete().eq("pagamento_id", id);
  const { error } = await supabase.from("pagamento").delete().eq("id", id);
  if (error) voltar(f, { erro: `Não foi possível desfazer: ${error.message}` });
  revalidatePath("/lancamentos");
  revalidatePath("/");
  voltar(f, { ok: "Pagamento desfeito. Os lançamentos voltaram a ficar em aberto." });
}
