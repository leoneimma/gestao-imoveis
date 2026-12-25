"use server";
import { revalidatePath } from "next/cache";
import { exigirLancar } from "@/lib/auth";
import { CATEGORIAS, type EntidadeDoc } from "@/lib/categorias-documento";

const rota = (e: EntidadeDoc, id: string) => (e === "pessoa" ? `/pessoas/${id}` : `/contratos/${id}`);

/** Registra um documento já enviado ao Storage (bucket "documentos"). */
export async function registrarAnexo(p: {
  entidade: EntidadeDoc; entidadeId: string; caminho: string; nome: string; categoria: string;
  descricao?: string; tipoMime: string; tamanho: number;
}) {
  const { supabase } = await exigirLancar();
  if (!p.caminho.startsWith(`${p.entidade}/${p.entidadeId}/`)) throw new Error("Caminho inválido.");
  if (!CATEGORIAS[p.entidade].some((c) => c.valor === p.categoria)) throw new Error("Categoria inválida.");
  const { error } = await supabase.from("anexo").insert({
    entidade: p.entidade, entidade_id: p.entidadeId, caminho: p.caminho, nome: p.nome, categoria: p.categoria,
    descricao: p.descricao || null, tipo_mime: p.tipoMime, tamanho: p.tamanho,
  });
  if (error) {
    await supabase.storage.from("documentos").remove([p.caminho]);
    throw new Error(error.message);
  }
  revalidatePath(rota(p.entidade, p.entidadeId));
}

export async function removerAnexo(id: string) {
  const { supabase } = await exigirLancar();
  const { data: a } = await supabase.from("anexo").select("entidade, entidade_id, caminho").eq("id", id).single();
  if (!a) return;
  await supabase.storage.from("documentos").remove([a.caminho]);
  await supabase.from("anexo").delete().eq("id", id);
  revalidatePath(rota(a.entidade as EntidadeDoc, a.entidade_id));
}
