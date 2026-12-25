"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirLancar } from "@/lib/auth";
import { txt, int, digitos } from "@/lib/form";
import { hojeBrasil } from "@/lib/format";

export async function salvarPessoa(f: FormData) {
  const { supabase, papel } = await exigirLancar();
  const id = txt(f, "id");
  const whats = digitos(txt(f, "whatsapp"));
  const tipo = (txt(f, "tipo") ?? "PF") as "PF" | "PJ";
  const data_obito = tipo === "PF" ? txt(f, "data_obito") : null;
  if (data_obito && data_obito > hojeBrasil()) redirect(`/pessoas/${id ?? "nova"}?erro=${encodeURIComponent("A data de óbito não pode ser futura.")}`);
  const registro = {
    tipo,
    nome: txt(f, "nome")!,
    nome_curto: txt(f, "nome_curto"),
    documento: digitos(txt(f, "documento")),
    rg: txt(f, "rg"),
    nacionalidade: txt(f, "nacionalidade"),
    profissao: txt(f, "profissao"),
    estado_civil: txt(f, "estado_civil"),
    // Só o administrador vê e altera o óbito. Quando outra pessoa salva, a data gravada não muda.
    ...(papel === "admin" && { data_obito }),
    filiacao_1: tipo === "PF" ? txt(f, "filiacao_1") : null,
    filiacao_2: tipo === "PF" ? txt(f, "filiacao_2") : null,
    email: txt(f, "email")?.toLowerCase() ?? null,
    whatsapp: whats ? (whats.startsWith("55") ? `+${whats}` : `+55${whats}`) : null,
    telefone: txt(f, "telefone"),
    cep: digitos(txt(f, "cep")),
    logradouro: txt(f, "logradouro"),
    numero: txt(f, "numero"),
    complemento: txt(f, "complemento"),
    bairro: txt(f, "bairro"),
    municipio_nome: txt(f, "municipio_nome"),
    uf: txt(f, "uf")?.toUpperCase() ?? null,
    municipio_ibge: int(f, "municipio_ibge"),
    observacao: txt(f, "observacao"),
    atualizado_em: new Date().toISOString(),
  };
  if (registro.municipio_ibge && registro.municipio_nome && registro.uf) {
    await supabase.from("municipio").upsert(
      { codigo_ibge: registro.municipio_ibge, nome: registro.municipio_nome, uf: registro.uf },
      { onConflict: "codigo_ibge", ignoreDuplicates: true },
    );
  }
  const { data, error } = id
    ? await supabase.from("pessoa").update(registro).eq("id", id).select("id").single()
    : await supabase.from("pessoa").insert(registro).select("id").single();
  if (error) throw new Error(error.message);
  revalidatePath("/pessoas");
  revalidatePath("/patrimonio", "layout");
  redirect(`/pessoas/${data.id}?ok=1`);
}

/** Liga uma pessoa física como representante de uma pessoa jurídica. */
export async function adicionarRepresentante(f: FormData) {
  const { supabase } = await exigirLancar();
  const empresa_id = txt(f, "empresa_id")!;
  const principal = f.get("principal") === "on";
  if (principal) await supabase.from("pessoa_representante").update({ principal: false }).eq("empresa_id", empresa_id);
  const { error } = await supabase.from("pessoa_representante").upsert(
    { empresa_id, representante_id: txt(f, "representante_id")!, cargo: txt(f, "cargo"), principal },
    { onConflict: "empresa_id,representante_id" },
  );
  if (error) redirect(`/pessoas/${empresa_id}?erro=${encodeURIComponent(error.message)}`);
  revalidatePath(`/pessoas/${empresa_id}`);
}

export async function removerRepresentante(f: FormData) {
  const { supabase } = await exigirLancar();
  const empresa_id = txt(f, "empresa_id")!;
  await supabase.from("pessoa_representante").delete().eq("id", txt(f, "id")!);
  revalidatePath(`/pessoas/${empresa_id}`);
}
