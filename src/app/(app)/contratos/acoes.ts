"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirLancar } from "@/lib/auth";
import { txt, num, int, bool } from "@/lib/form";
import { VIGENCIA, contratosDaSala, situacaoSala } from "@/lib/ocupacao";

const addMesesData = (iso: string, meses: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + meses);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

function camposContrato(f: FormData) {
  const inicio = txt(f, "inicio")!;
  const prazo = int(f, "prazo_meses");
  return {
    codigo: txt(f, "codigo"),
    locador_id: txt(f, "locador_id")!,
    beneficiario_id: txt(f, "beneficiario_id") ?? txt(f, "locador_id")!,
    administradora_id: txt(f, "administradora_id"),
    taxa_administracao_pct: num(f, "taxa_administracao_pct"),
    finalidade: txt(f, "finalidade"),
    status: (txt(f, "status") ?? "minuta") as "minuta" | "ativo" | "em_desocupacao" | "encerrado",
    data_assinatura: txt(f, "data_assinatura"),
    inicio,
    prazo_meses: prazo,
    fim: txt(f, "fim") ?? (prazo ? addMesesData(inicio, prazo) : null),
    prorrogacao_automatica: bool(f, "prorrogacao_automatica"),
    dia_vencimento: int(f, "dia_vencimento") ?? 10,
    vencimento_mes_seguinte: bool(f, "vencimento_mes_seguinte"),
    indices: f.getAll("indices").map(String),
    criterio_reajuste: (txt(f, "criterio_reajuste") ?? "maior") as "maior" | "media" | "unico",
    mes_base_reajuste: int(f, "mes_base_reajuste"),
    multa_atraso_pct: num(f, "multa_atraso_pct") ?? 5,
    juros_mes_pct: num(f, "juros_mes_pct") ?? 1,
    juros_compostos: bool(f, "juros_compostos"),
    indice_correcao: txt(f, "indice_correcao"),
    multa_rescisoria_alugueis: num(f, "multa_rescisoria_alugueis"),
    aviso_previo_dias: int(f, "aviso_previo_dias"),
    observacao: txt(f, "observacao"),
    atualizado_em: new Date().toISOString(),
  };
}

type Supa = Awaited<ReturnType<typeof exigirLancar>>["supabase"];

/** Imóvel do contrato a partir das salas/apts marcadas (todas precisam ser do mesmo prédio). */
async function edificacaoDasSalas(supabase: Supa, unidades: string[]) {
  if (!unidades.length) throw new Error("Marque ao menos uma sala/apt do contrato.");
  const { data } = await supabase.from("unidade").select("imovel_id").in("id", unidades);
  const predios = [...new Set((data ?? []).map((u) => u.imovel_id as string))];
  if (predios.length !== 1) throw new Error("As salas/apts marcadas são de imóveis diferentes. Um contrato só pode ter salas/apts do mesmo imóvel.");
  return predios[0];
}

/** Salas marcadas no formulário. Para um imóvel inteiro, sem salas, cria a sala "Inteiro", que o representa no contrato. */
async function salasMarcadas(supabase: Supa, f: FormData) {
  const marcadas = f.getAll("unidades").map(String);
  const inteiros = marcadas.filter((m) => m.startsWith("inteiro:")).map((m) => m.slice(8));
  if (!inteiros.length) return marcadas;
  if (marcadas.length > 1) throw new Error("Escolha um só imóvel inteiro, sem outras salas/apts.");
  const imovel_id = inteiros[0];
  // Um imóvel com contrato precisa ser visto por toda a equipe.
  const { data: im } = await supabase.from("imovel").select("nos_alugueis").eq("id", imovel_id).single();
  if (!im?.nos_alugueis) {
    const { data } = await supabase.from("imovel").update({ nos_alugueis: true }).eq("id", imovel_id).select("id");
    if (!data?.length) throw new Error("Este imóvel ainda não está visível para a equipe. Peça ao administrador para criar o contrato.");
  }
  const { data: sala, error } = await supabase.from("unidade").insert({ imovel_id, codigo: "Inteiro" }).select("id").single();
  if (error) throw new Error(error.message);
  return [sala.id as string];
}

/** Grava "alugada" ou "vaga" nas salas conforme os contratos em vigor. */
async function atualizarSituacao(supabase: Supa, unidades: string[]) {
  const { data } = await supabase.from("unidade").select(`id, situacao, contrato_unidade(contrato:contrato_id(${VIGENCIA}))`).in("id", unidades);
  for (const u of data ?? []) {
    const situacao = situacaoSala(u.situacao, contratosDaSala(u.contrato_unidade));
    if (situacao !== u.situacao) await supabase.from("unidade").update({ situacao: situacao as "vaga" }).eq("id", u.id);
  }
  revalidatePath("/", "layout");
}

export async function criarContrato(f: FormData) {
  const { supabase } = await exigirLancar();
  const unidades = await salasMarcadas(supabase, f);
  const reg = { ...camposContrato(f), imovel_id: await edificacaoDasSalas(supabase, unidades) };
  const { data: c, error } = await supabase.from("contrato").insert(reg).select("id").single();
  if (error) throw new Error(error.message);
  await supabase.from("contrato_unidade").insert(unidades.map((u) => ({ contrato_id: c.id, unidade_id: u })));
  // Locatários: a posição marcada como principal é a do radio "locatario_principal".
  const idxPrincipal = Number(txt(f, "locatario_principal") ?? 0);
  const locs = f.getAll("locatario_id").map(String).map((id, i) => ({ id, principal: i === idxPrincipal }));
  const vistos = new Set<string>();
  const locatarios = locs.filter((l) => l.id && !vistos.has(l.id) && vistos.add(l.id));
  if (locatarios.length && !locatarios.some((l) => l.principal)) locatarios[0].principal = true;
  const partes = [
    ...locatarios.map((l) => ({ pessoa_id: l.id, papel: "locatario" as const, principal: l.principal })),
    { pessoa_id: txt(f, "fiador_id"), papel: "fiador" as const, principal: false },
  ].filter((p) => p.pessoa_id);
  if (partes.length) await supabase.from("contrato_parte").insert(partes.map((p) => ({ ...p, contrato_id: c.id })));
  const valores = (["ALUGUEL", "CONDOMINIO", "IPTU"] as const)
    .map((conta) => ({ conta, valor: num(f, `valor_${conta}`) }))
    .filter((v) => v.valor);
  if (valores.length)
    await supabase.from("contrato_valor").insert(valores.map((v) => ({ ...v, contrato_id: c.id, vigencia_inicio: reg.inicio, motivo: "inicial" })));
  await atualizarSituacao(supabase, unidades);
  revalidatePath("/contratos");
  redirect(`/contratos/${c.id}`);
}

export async function atualizarContrato(f: FormData) {
  const { supabase } = await exigirLancar();
  const id = txt(f, "id")!;
  const unidades = await salasMarcadas(supabase, f);
  const imovel_id = await edificacaoDasSalas(supabase, unidades);
  // Troca as salas: tira as antigas, atualiza o contrato (e o imóvel) e grava as novas.
  const { data: antigas } = await supabase.from("contrato_unidade").select("unidade_id").eq("contrato_id", id);
  const mudou = new Set((antigas ?? []).map((a) => a.unidade_id)).size !== unidades.length || (antigas ?? []).some((a) => !unidades.includes(a.unidade_id));
  if (mudou) await supabase.from("contrato_unidade").delete().eq("contrato_id", id);
  const { error } = await supabase.from("contrato").update({ ...camposContrato(f), imovel_id }).eq("id", id);
  if (error) throw new Error(error.message);
  if (mudou) {
    const r = await supabase.from("contrato_unidade").insert(unidades.map((u) => ({ contrato_id: id, unidade_id: u })));
    if (r.error) throw new Error(r.error.message);
  }
  await atualizarSituacao(supabase, [...new Set([...unidades, ...(antigas ?? []).map((a) => a.unidade_id as string)])]);
  revalidatePath(`/contratos/${id}`);
}

/** Novo valor a partir de uma data: encerra a vigência anterior da mesma conta. */
export async function novoValor(f: FormData) {
  const { supabase } = await exigirLancar();
  const contrato_id = txt(f, "contrato_id")!;
  const conta = txt(f, "conta")!;
  const inicio = txt(f, "vigencia_inicio")!;
  const fim = txt(f, "vigencia_fim");
  const anterior = new Date(inicio + "T00:00:00Z");
  anterior.setUTCDate(anterior.getUTCDate() - 1);
  if (!fim) {
    await supabase.from("contrato_valor").update({ vigencia_fim: anterior.toISOString().slice(0, 10) })
      .eq("contrato_id", contrato_id).eq("conta", conta).is("vigencia_fim", null).lt("vigencia_inicio", inicio);
  }
  const { error } = await supabase.from("contrato_valor").insert({
    contrato_id, conta, valor: num(f, "valor")!, vigencia_inicio: inicio, vigencia_fim: fim,
    motivo: txt(f, "motivo") ?? "acordo", observacao: txt(f, "observacao"),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/contratos/${contrato_id}`);
}

export async function adicionarParte(f: FormData) {
  const { supabase } = await exigirLancar();
  const contrato_id = txt(f, "contrato_id")!;
  const { error } = await supabase.from("contrato_parte").insert({
    contrato_id, pessoa_id: txt(f, "pessoa_id")!, papel: txt(f, "papel") as "locatario", principal: bool(f, "principal"),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/contratos/${contrato_id}`);
}

export async function removerParte(f: FormData) {
  const { supabase } = await exigirLancar();
  const contrato_id = txt(f, "contrato_id")!;
  const { error } = await supabase.from("contrato_parte").delete().eq("id", txt(f, "id")!);
  if (error) throw new Error(error.message);
  revalidatePath(`/contratos/${contrato_id}`);
}

export async function adicionarUnidade(f: FormData) {
  const { supabase } = await exigirLancar();
  const contrato_id = txt(f, "contrato_id")!;
  const { error } = await supabase.from("contrato_unidade").insert({ contrato_id, unidade_id: txt(f, "unidade_id")! });
  if (error) throw new Error(error.message);
  revalidatePath(`/contratos/${contrato_id}`);
}

export async function adicionarEvento(f: FormData) {
  const { supabase } = await exigirLancar();
  const contrato_id = txt(f, "contrato_id")!;
  const { error } = await supabase.from("contrato_evento").insert({
    contrato_id, tipo: txt(f, "tipo")!, data: txt(f, "data")!, descricao: txt(f, "descricao"),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/contratos/${contrato_id}`);
}

export async function adicionarGarantia(f: FormData) {
  const { supabase } = await exigirLancar();
  const contrato_id = txt(f, "contrato_id")!;
  const { error } = await supabase.from("garantia").insert({
    contrato_id, tipo: txt(f, "tipo") as "caucao", valor: num(f, "valor"), data_deposito: txt(f, "data_deposito"),
    indice_correcao: txt(f, "indice_correcao"), pessoa_id: txt(f, "pessoa_id"), descricao: txt(f, "descricao"),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/contratos/${contrato_id}`);
}

/** Grava o caminho do PDF assinado (já enviado ao Storage) e apaga o arquivo anterior. */
export async function registrarArquivoAssinado(contratoId: string, caminho: string) {
  const { supabase } = await exigirLancar();
  if (!caminho.startsWith(`contrato/${contratoId}/`)) throw new Error("Caminho inválido.");
  const { data: atual } = await supabase.from("contrato").select("arquivo_assinado").eq("id", contratoId).single();
  const { error } = await supabase.from("contrato").update({ arquivo_assinado: caminho, arquivo_assinado_em: new Date().toISOString() }).eq("id", contratoId);
  if (error) throw new Error(error.message);
  if (atual?.arquivo_assinado && atual.arquivo_assinado !== caminho) await supabase.storage.from("contratos").remove([atual.arquivo_assinado]);
  revalidatePath(`/contratos/${contratoId}`);
}

export async function removerArquivoAssinado(contratoId: string) {
  const { supabase } = await exigirLancar();
  const { data: atual } = await supabase.from("contrato").select("arquivo_assinado").eq("id", contratoId).single();
  if (atual?.arquivo_assinado) await supabase.storage.from("contratos").remove([atual.arquivo_assinado]);
  await supabase.from("contrato").update({ arquivo_assinado: null, arquivo_assinado_em: null }).eq("id", contratoId);
  revalidatePath(`/contratos/${contratoId}`);
}
