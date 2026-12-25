"use server";
import { codinomeRepetido, definirCodinome } from "@/lib/codinome";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirEditarPatrimonio } from "@/lib/auth";
import { bool, digitos, int, num, txt } from "@/lib/form";
import { LIMITE_PDF, lerFracao } from "@/lib/patrimonio";

type Aviso = { erro?: string; ok?: string };
function voltar(rota: string, aviso: Aviso, ancora = ""): never {
  redirect(`${rota}${rota.includes("?") ? "&" : "?"}${new URLSearchParams(aviso as Record<string, string>)}${ancora}`);
}
const agora = () => new Date().toISOString();
const repetido = (e: { code?: string; message: string }, msg: string) => (e.code === "23505" ? msg : e.message);
const rotaImovel = (id: string) => `/patrimonio/${id}`;
const rotaRegistro = (id: string) => `/patrimonio/registro/${id}`;

// --------------------------------------------------------------- imóvel
export async function salvarPatImovel(f: FormData) {
  const { supabase } = await exigirEditarPatrimonio();
  const id = txt(f, "id");
  const rota = id ? rotaImovel(id) : "/patrimonio";
  const c = definirCodinome(txt(f, "nome"), txt(f, "logradouro"), txt(f, "numero"));
  if ("erro" in c) voltar(rota, { erro: c.erro });
  const reg = {
    nome: c.codinome, apelido: txt(f, "apelido"), nos_alugueis: txt(f, "nos_alugueis") === "sim", classificacao: txt(f, "classificacao"), situacao: txt(f, "situacao") ?? "proprio",
    zona: txt(f, "zona") ?? "urbana", logradouro: txt(f, "logradouro"), numero: txt(f, "numero"), complemento: txt(f, "complemento"),
    bairro: txt(f, "bairro"), cep: digitos(txt(f, "cep")), municipio_nome: txt(f, "municipio_nome"), uf: txt(f, "uf")?.toUpperCase() ?? null,
    area_terreno_m2: num(f, "area_terreno_m2"), area_averbada_m2: num(f, "area_averbada_m2"), area_construida_m2: num(f, "area_construida_m2"),
    cib: txt(f, "cib"), irpf_grupo: txt(f, "irpf_grupo"), irpf_codigo: txt(f, "irpf_codigo"),
    incra_codigo: txt(f, "incra_codigo"), ccir: txt(f, "ccir"), car: txt(f, "car"), modulo_fiscal_ha: num(f, "modulo_fiscal_ha"),
    georreferenciado: txt(f, "georreferenciado") === null ? null : txt(f, "georreferenciado") === "sim",
    observacao: txt(f, "observacao"), atualizado_em: agora(),
  };
  // O código do IBGE só vale para o município gravado; se ele mudar aqui, o código antigo sai.
  const { data: atual } = id ? await supabase.from("imovel").select("municipio_nome, uf").eq("id", id).maybeSingle() : { data: null };
  const mudouCidade = !!atual && (atual.municipio_nome !== reg.municipio_nome || atual.uf !== reg.uf);
  const r = id
    ? await supabase.from("imovel").update({ ...reg, ...(mudouCidade && { municipio_ibge: null }) }).eq("id", id).select("id").single()
    : await supabase.from("imovel").insert({ ...reg, tipo: "patrimonial" }).select("id").single();
  if (r.error) voltar(rota, { erro: /não pode sair dos aluguéis/.test(r.error.message) ? "Este imóvel tem salas, contratos ou despesas, por isso toda a equipe precisa vê-lo." : repetido(r.error, codinomeRepetido(reg.nome)) });
  revalidatePath("/", "layout");
  voltar(rotaImovel(r.data.id), { ok: `Imóvel ${reg.nome} salvo.` });
}

// --------------------------------------------------------------- titulares
export async function salvarTitularidade(f: FormData) {
  const { supabase } = await exigirEditarPatrimonio();
  const imovel = txt(f, "imovel_id")!;
  const id = txt(f, "id");
  const rota = rotaImovel(imovel);
  const fr = lerFracao(txt(f, "fracao") ?? "");
  if (!fr) voltar(rota, { erro: "Escreva a fração como 1/3 ou 33,5, maior que zero e até o inteiro." }, "#titulares");
  let titular_id = txt(f, "titular_id");
  if (!titular_id) {
    const nome = txt(f, "novo_nome");
    if (!nome) voltar(rota, { erro: "Escolha o titular ou escreva o nome de um novo." }, "#titulares");
    const documento = digitos(txt(f, "novo_documento"));
    if (documento && documento.length !== 11 && documento.length !== 14) voltar(rota, { erro: "O CPF tem 11 números e o CNPJ, 14." }, "#titulares");
    const r = await supabase.from("pat_titular").insert({ nome, documento }).select("id").single();
    if (r.error) voltar(rota, { erro: repetido(r.error, "Já existe um titular com esse nome. Escolha-o na lista.") }, "#titulares");
    titular_id = r.data.id as string;
  }
  const reg = {
    imovel_id: imovel, titular_id, direito: txt(f, "direito") ?? "plena", fracao_num: fr.num, fracao_den: fr.den,
    inicio: txt(f, "inicio"), fim: txt(f, "fim"), presumida: bool(f, "presumida"), observacao: txt(f, "observacao"),
  };
  const { error } = id ? await supabase.from("pat_titularidade").update(reg).eq("id", id) : await supabase.from("pat_titularidade").insert(reg);
  if (error) voltar(rota, { erro: `Não foi possível salvar o titular: ${error.message}` }, "#titulares");
  revalidatePath("/patrimonio", "layout");
  voltar(rota, { ok: "Titular salvo." }, "#titulares");
}

export async function excluirTitularidade(f: FormData) {
  const { supabase } = await exigirEditarPatrimonio();
  const rota = rotaImovel(txt(f, "imovel_id")!);
  const { error } = await supabase.from("pat_titularidade").delete().eq("id", txt(f, "id")!);
  if (error) voltar(rota, { erro: error.message }, "#titulares");
  revalidatePath("/patrimonio", "layout");
  voltar(rota, { ok: "Titular retirado do imóvel." }, "#titulares");
}

// --------------------------------------------------------------- registro e certidão
export async function salvarRegistro(f: FormData) {
  const { supabase } = await exigirEditarPatrimonio();
  const id = txt(f, "id");
  const imovel = txt(f, "imovel_id");
  const rota = id ? rotaRegistro(id) : imovel ? rotaImovel(imovel) : "/patrimonio";
  const numero = digitos(txt(f, "numero"));
  const cartorio = txt(f, "cartorio");
  if (!numero || !cartorio) voltar(rota, { erro: "Informe o número do registro e o cartório." });
  const reg = {
    tipo: txt(f, "tipo") ?? "matricula", numero, cartorio, cnm: txt(f, "cnm"), livro: txt(f, "livro"), folha: txt(f, "folha"),
    aberto_em: txt(f, "aberto_em"), denominacao: txt(f, "denominacao"), lote: txt(f, "lote"), quadra: txt(f, "quadra"), setor: txt(f, "setor"),
    area_m2: num(f, "area_m2"), descricao: txt(f, "descricao"), registro_anterior: txt(f, "registro_anterior"),
    situacao: txt(f, "situacao") ?? "ativo", observacao: txt(f, "observacao"), atualizado_em: agora(),
  };
  const r = id
    ? await supabase.from("pat_registro").update(reg).eq("id", id).select("id").single()
    : await supabase.from("pat_registro").insert({ ...reg, imovel_id: imovel, relacao: imovel ? "proprio" : "terceiro" }).select("id").single();
  if (r.error) voltar(rota, { erro: repetido(r.error, "Esse registro já está cadastrado nesse cartório.") });
  revalidatePath("/patrimonio", "layout");
  voltar(rotaRegistro(r.data.id), { ok: "Registro salvo." });
}

export async function salvarCertidao(f: FormData) {
  const { supabase } = await exigirEditarPatrimonio();
  const registro = txt(f, "registro_id")!;
  const id = txt(f, "id");
  const reg = {
    registro_id: registro, arquivo_id: txt(f, "arquivo_id"), emitida_em: txt(f, "emitida_em"), folhas_recebidas: int(f, "folhas_recebidas"),
    folhas_total: int(f, "folhas_total"), autenticidade: txt(f, "autenticidade"), observacao: txt(f, "observacao"),
  };
  const { error } = id ? await supabase.from("pat_certidao").update(reg).eq("id", id) : await supabase.from("pat_certidao").insert(reg);
  if (error) voltar(rotaRegistro(registro), { erro: error.code === "23514" ? "As folhas recebidas não podem passar do total." : error.message }, "#certidoes");
  revalidatePath("/patrimonio", "layout");
  voltar(rotaRegistro(registro), { ok: "Certidão salva." }, "#certidoes");
}

// --------------------------------------------------------------- atos
/** Salva o ato. "Salvar e conferir" marca como conferido; "Salvar" deixa a conferir. */
export async function salvarAto(f: FormData) {
  const { supabase, user } = await exigirEditarPatrimonio();
  const registro = txt(f, "registro_id")!;
  const id = txt(f, "ato_id");
  const base = rotaRegistro(registro);
  const rota = id ? `${base}?ato=${id}` : base;
  const natureza = txt(f, "natureza");
  const numero = int(f, "numero");
  if (!natureza || numero === null) voltar(rota, { erro: "Informe o número e a natureza do ato." });
  const conferir = f.get("acao") === "conferir";
  const reg = {
    registro_id: registro, tipo: txt(f, "tipo") ?? "R", numero, data: txt(f, "data"), protocolo: txt(f, "protocolo"), natureza,
    resumo: txt(f, "resumo"), valor: num(f, "valor"), moeda: txt(f, "moeda") ?? "R$", valor_fiscal: num(f, "valor_fiscal"), titulo: txt(f, "titulo"),
    pagina: int(f, "pagina"), onus: bool(f, "onus"), cancelado_por_id: txt(f, "cancelado_por_id"), duvida: conferir ? null : txt(f, "duvida"),
    conferido_em: conferir ? agora() : null, conferido_por: conferir ? user.id : null, atualizado_em: agora(),
  };
  const r = id
    ? await supabase.from("pat_ato").update(reg).eq("id", id).select("id").single()
    : await supabase.from("pat_ato").insert(reg).select("id").single();
  if (r.error) voltar(rota, { erro: repetido(r.error, "Já existe um ato com esse número neste registro.") });

  // Partes: grava as da tela e só então retira as que saíram, para nunca ficar sem nenhuma.
  const ato = r.data.id as string;
  const papeis = f.getAll("parte_papel").map(String), nomes = f.getAll("parte_nome").map((v) => String(v).trim());
  const fracoes = f.getAll("parte_fracao").map((v) => String(v).trim()), ids = f.getAll("parte_id").map(String);
  const mantidas: string[] = [];
  for (let i = 0; i < nomes.length; i++) {
    if (!nomes[i]) continue;
    const parte = { ato_id: ato, papel: papeis[i], nome: nomes[i], fracao: fracoes[i] || null, ordem: i };
    const p = ids[i]
      ? await supabase.from("pat_ato_parte").update(parte).eq("id", ids[i]).eq("ato_id", ato).select("id").single()
      : await supabase.from("pat_ato_parte").insert(parte).select("id").single();
    if (p.error) voltar(`${base}?ato=${ato}`, { erro: `O ato foi salvo, mas uma parte não: ${p.error.message}` });
    mantidas.push(p.data.id as string);
  }
  let apagar = supabase.from("pat_ato_parte").delete().eq("ato_id", ato);
  if (mantidas.length) apagar = apagar.not("id", "in", `(${mantidas.join(",")})`);
  const { error: e2 } = await apagar;
  if (e2) voltar(`${base}?ato=${ato}`, { erro: `O ato foi salvo, mas não consegui retirar uma parte: ${e2.message}` });

  revalidatePath("/patrimonio", "layout");
  if (!conferir) voltar(`${base}?ato=${ato}`, { ok: "Ato salvo. Continua a conferir." });
  const { data: prox } = await supabase.from("pat_ato").select("id").eq("registro_id", registro).is("conferido_em", null).order("data").order("numero").limit(1);
  voltar(prox?.length ? `${base}?ato=${prox[0].id}` : base, { ok: prox?.length ? "Ato conferido. Este é o próximo." : "Todos os atos deste registro estão conferidos." });
}

export async function excluirAto(f: FormData) {
  const { supabase } = await exigirEditarPatrimonio();
  const registro = txt(f, "registro_id")!;
  const { error } = await supabase.from("pat_ato").delete().eq("id", txt(f, "id")!).eq("registro_id", registro);
  if (error) voltar(rotaRegistro(registro), { erro: error.message });
  revalidatePath("/patrimonio", "layout");
  voltar(rotaRegistro(registro), { ok: "Ato excluído." });
}

// --------------------------------------------------------------- PDFs
/** Registra um PDF já enviado ao Storage e guarda o texto das páginas para a pesquisa. */
export async function registrarPdf(p: { registroId: string; caminho: string; nome: string; tamanho: number; paginas: string[] }): Promise<{ erro?: string }> {
  const { supabase, user } = await exigirEditarPatrimonio();
  if (!p.caminho.startsWith(`${p.registroId}/`) || p.caminho.includes("..")) return { erro: "Caminho inválido." };
  if (p.tamanho > LIMITE_PDF) return { erro: "O arquivo passa de 50 MB." };
  const falhou = async (msg: string) => {
    await supabase.storage.from("patrimonio").remove([p.caminho]);
    return { erro: msg };
  };
  const { data: espera, error: e0 } = await supabase.from("pat_arquivo").select("id").eq("registro_id", p.registroId).is("caminho", null).order("criado_em").limit(1);
  if (e0) return falhou(e0.message);
  const reg = { nome: p.nome, caminho: p.caminho, tamanho: p.tamanho, paginas: p.paginas.length || null, enviado_em: agora(), enviado_por: user.id };
  const r = espera?.length
    ? await supabase.from("pat_arquivo").update(reg).eq("id", espera[0].id).select("id").single()
    : await supabase.from("pat_arquivo").insert({ ...reg, registro_id: p.registroId }).select("id").single();
  if (r.error) return falhou(r.error.message);
  const linhas = p.paginas.map((texto, i) => ({ arquivo_id: r.data.id, pagina: i + 1, texto: texto.replace(/\u0000/g, "").slice(0, 100_000) }));
  if (linhas.length) {
    const { error } = await supabase.from("pat_pagina").upsert(linhas);
    if (error) return { erro: `O PDF foi guardado, mas o texto não entrou na pesquisa: ${error.message}` };
  }
  revalidatePath("/patrimonio", "layout");
  return {};
}

/** Apaga o PDF. O registro e os atos continuam. */
export async function removerPdf(f: FormData) {
  const { supabase } = await exigirEditarPatrimonio();
  const registro = txt(f, "registro_id")!;
  const id = txt(f, "id")!;
  const { data: a } = await supabase.from("pat_arquivo").select("caminho").eq("id", id).eq("registro_id", registro).single();
  if (a?.caminho) {
    const { error } = await supabase.storage.from("patrimonio").remove([a.caminho]);
    if (error) voltar(rotaRegistro(registro), { erro: `Não foi possível apagar o arquivo: ${error.message}` });
  }
  await supabase.from("pat_pagina").delete().eq("arquivo_id", id);
  const { error } = await supabase.from("pat_arquivo").update({ caminho: null, tamanho: null, enviado_em: null, enviado_por: null }).eq("id", id);
  if (error) voltar(rotaRegistro(registro), { erro: error.message });
  revalidatePath("/patrimonio", "layout");
  voltar(rotaRegistro(registro), { ok: "PDF apagado." });
}
