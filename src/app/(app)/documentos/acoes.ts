"use server";
import { revalidatePath } from "next/cache";
import { exigirLancar } from "@/lib/auth";
import { txt } from "@/lib/form";

export async function salvarModelo(f: FormData) {
  const { supabase } = await exigirLancar();
  const id = txt(f, "id");
  const reg = { nome: txt(f, "nome")!, tipo: txt(f, "tipo") ?? "contrato", conteudo: txt(f, "conteudo")!, atualizado_em: new Date().toISOString() };
  const { error } = id ? await supabase.from("modelo_documento").update(reg).eq("id", id) : await supabase.from("modelo_documento").insert(reg);
  if (error) throw new Error(error.message);
  revalidatePath("/documentos");
}
