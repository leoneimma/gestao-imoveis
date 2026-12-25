"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/auth";
import { txt, num, int, digitos } from "@/lib/form";
import { numero } from "@/lib/format";
import { codinomeRepetido, definirCodinome } from "@/lib/codinome";

function voltar(aviso: { erro?: string; ok?: string }): never {
  const q = new URLSearchParams(aviso as Record<string, string>);
  redirect(`/imoveis?${q}`);
}

const erroImovel = (e: { code?: string; message: string }, codinome: string) =>
  e.code === "23505" && /imovel_nome_unico/.test(e.message) ? codinomeRepetido(codinome) : e.message;

const r3 = (n: number) => Math.round(n * 1000) / 1000;

type Supa = Awaited<ReturnType<typeof exigirAdmin>>["supabase"];
async function proprietarioDaPessoa(supabase: Supa, pessoa_id: string) {
  const { data } = await supabase.from("proprietario").select("id").eq("pessoa_id", pessoa_id).maybeSingle();
  if (data) return data.id as string;
  const r = await supabase.from("proprietario").insert({ pessoa_id }).select("id").single();
  if (r.error) voltar({ erro: `Não consegui registrar o proprietário: ${r.error.message}` });
  return r.data.id as string;
}

export async function salvarImovel(f: FormData) {
  const { supabase } = await exigirAdmin();
  const id = txt(f, "id");
  const c = definirCodinome(txt(f, "nome"), txt(f, "logradouro"), txt(f, "numero"));
  if ("erro" in c) voltar({ erro: c.erro });
  const reg = {
    nome: c.codinome,
    apelido: txt(f, "apelido"),
    tipo: txt(f, "tipo") ?? "comercial",
    cep: digitos(txt(f, "cep")),
    logradouro: txt(f, "logradouro"),
    numero: txt(f, "numero"),
    complemento: txt(f, "complemento"),
    bairro: txt(f, "bairro"),
    municipio_nome: txt(f, "municipio_nome"),
    uf: txt(f, "uf"),
    municipio_ibge: int(f, "municipio_ibge"),
  };
  if (reg.municipio_ibge && reg.municipio_nome && reg.uf)
    await supabase.from("municipio").upsert({ codigo_ibge: reg.municipio_ibge, nome: reg.municipio_nome, uf: reg.uf }, { ignoreDuplicates: true });
  if (id) {
    const { error } = await supabase.from("imovel").update(reg).eq("id", id);
    if (error) voltar({ erro: erroImovel(error, reg.nome) });
    revalidatePath("/imoveis");
    voltar({ ok: `Imóvel ${reg.nome} salvo.` });
  }

  // Novo imóvel: proprietários escolhidos no próprio formulário.
  const pessoasSel = f.getAll("prop_pessoa_id").map(String);
  const pcts = f.getAll("prop_percentual").map((v) => Number(String(v).replace(",", ".")));
  const donos = pessoasSel.map((p, i) => ({ pessoa_id: p, percentual: pcts[i] })).filter((d) => d.pessoa_id);
  if (!donos.length) voltar({ erro: "Escolha pelo menos um proprietário do imóvel." });
  if (donos.some((d) => !(d.percentual > 0 && d.percentual <= 100))) voltar({ erro: "Cada proprietário precisa de um percentual entre 0 e 100." });
  if (new Set(donos.map((d) => d.pessoa_id)).size !== donos.length) voltar({ erro: "A mesma pessoa foi escolhida duas vezes como proprietária." });
  const total = r3(donos.reduce((s, d) => s + d.percentual, 0));
  if (total !== 100) voltar({ erro: `Os percentuais dos proprietários somam ${numero(total, 3)}%. Devem somar 100%.` });

  const { data: jaExiste } = await supabase.from("imovel").select("id").eq("nome", reg.nome).maybeSingle();
  if (jaExiste) voltar({ erro: codinomeRepetido(reg.nome) });
  const { data: novo, error } = await supabase.from("imovel").insert(reg).select("id").single();
  if (error) voltar({ erro: erroImovel(error, reg.nome) });
  for (const d of donos) {
    const proprietario_id = await proprietarioDaPessoa(supabase, d.pessoa_id);
    const r = await supabase.from("imovel_proprietario").insert({ imovel_id: novo.id, proprietario_id, percentual: d.percentual });
    if (r.error) voltar({ erro: `Imóvel criado, mas um proprietário não foi gravado: ${r.error.message}` });
  }
  revalidatePath("/imoveis");
  voltar({ ok: `Imóvel ${reg.nome} criado com ${donos.length} proprietário(s).` });
}

export async function salvarUnidade(f: FormData) {
  const { supabase } = await exigirAdmin();
  const id = txt(f, "id");
  const reg = {
    imovel_id: txt(f, "imovel_id")!,
    codigo: txt(f, "codigo")!,
    andar: int(f, "andar"),
    area_privativa_m2: num(f, "area_privativa_m2"),
    area_sacada_m2: num(f, "area_sacada_m2"),
    area_banheiro_m2: num(f, "area_banheiro_m2"),
    area_total_m2: num(f, "area_total_m2"),
    situacao: txt(f, "situacao") as "alugada" | "vaga" | "uso_proprietario" | "temporada" | "reforma",
    usuario_proprietario_id: txt(f, "usuario_proprietario_id"),
    matricula_id: txt(f, "matricula_id"),
    condominio_padrao: num(f, "condominio_padrao"),
    iptu_mensal_padrao: num(f, "iptu_mensal_padrao"),
    aluguel_referencia: num(f, "aluguel_referencia"),
    medidor_rge: txt(f, "medidor_rge"),
    codigo_rge: txt(f, "codigo_rge"),
    codigo_corsan: txt(f, "codigo_corsan"),
    observacao: txt(f, "observacao"),
  };
  if (!reg.codigo) voltar({ erro: "Informe o número da sala/apt." });
  const { error } = id ? await supabase.from("unidade").update(reg).eq("id", id) : await supabase.from("unidade").insert(reg);
  if (error) voltar({ erro: error.code === "23505" ? `Já existe a sala ${reg.codigo} neste imóvel.` : `Não foi possível salvar a sala: ${error.message}` });
  // Imóvel com salas precisa ser visto por toda a equipe.
  await supabase.from("imovel").update({ nos_alugueis: true }).eq("id", reg.imovel_id).eq("nos_alugueis", false);
  revalidatePath("/", "layout");
  voltar({ ok: `Sala/apt ${reg.codigo} salva.` });
}

export async function salvarProprietario(f: FormData) {
  const { supabase } = await exigirAdmin();
  const imovel_id = txt(f, "imovel_id")!;
  const pessoa_id = txt(f, "pessoa_id");
  const percentual = num(f, "percentual");
  if (!pessoa_id) voltar({ erro: "Escolha a pessoa proprietária." });
  if (!percentual || percentual <= 0 || percentual > 100) voltar({ erro: "Informe um percentual entre 0 e 100." });
  const proprietario_id = await proprietarioDaPessoa(supabase, pessoa_id);
  const { data: atuais } = await supabase.from("imovel_proprietario").select("proprietario_id, percentual").eq("imovel_id", imovel_id);
  const outros = r3((atuais ?? []).filter((a) => a.proprietario_id !== proprietario_id).reduce((s, a) => s + Number(a.percentual), 0));
  if (r3(outros + percentual) > 100) voltar({ erro: `Com esse percentual o total passaria de 100% (os demais já somam ${numero(outros, 3)}%). Ajuste ou remova outro proprietário antes.` });
  const { error } = await supabase.from("imovel_proprietario").upsert({ imovel_id, proprietario_id, percentual });
  if (error) voltar({ erro: error.message });
  revalidatePath("/imoveis");
  voltar({ ok: "Proprietário salvo." });
}

export async function removerProprietario(f: FormData) {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("imovel_proprietario").delete().eq("imovel_id", txt(f, "imovel_id")!).eq("proprietario_id", txt(f, "proprietario_id")!);
  if (error) voltar({ erro: error.message });
  revalidatePath("/imoveis");
  voltar({ ok: "Proprietário removido do imóvel." });
}

export async function salvarMatricula(f: FormData) {
  const { supabase } = await exigirAdmin();
  const imovel_id = txt(f, "imovel_id")!;
  const sair = (aviso: { erro?: string; ok?: string }): never => {
    if (!f.get("na_ficha")) voltar(aviso);
    revalidatePath("/patrimonio", "layout");
    redirect(`/patrimonio/${imovel_id}?${new URLSearchParams(aviso as Record<string, string>)}`);
  };
  const { data: m, error } = await supabase.from("matricula_iptu")
    .upsert({ imovel_id, inscricao: txt(f, "inscricao")!, descricao: txt(f, "descricao"), area_m2: num(f, "area_m2") }, { onConflict: "imovel_id,inscricao" })
    .select("id").single();
  if (error) sair({ erro: `Não foi possível salvar a inscrição de IPTU: ${error.message}` });
  const ano = int(f, "ano");
  const valor = num(f, "valor_anual");
  if (m && ano && valor) {
    const r = await supabase.from("iptu_anual").upsert({ matricula_id: m.id, ano, valor_anual: valor }, { onConflict: "matricula_id,ano" });
    if (r.error) sair({ erro: `Não foi possível salvar o IPTU do ano: ${r.error.message}` });
  }
  revalidatePath("/imoveis");
  sair({ ok: "Inscrição de IPTU salva." });
}

