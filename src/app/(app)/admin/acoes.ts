"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/auth";
import { txt } from "@/lib/form";

export async function salvarUsuario(f: FormData) {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("usuario_autorizado").upsert({
    email: txt(f, "email")!.toLowerCase(), papel: txt(f, "papel") as "leitor", nome: txt(f, "nome"),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

/** Liga ou desliga a permissão "ver patrimônio" de um usuário. */
export async function alternarPatrimonio(f: FormData) {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("usuario_autorizado").update({ ver_patrimonio: f.get("ver") === "sim" }).eq("email", txt(f, "email")!);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

export async function removerUsuario(f: FormData) {
  const { supabase } = await exigirAdmin();
  const email = txt(f, "email")!;
  await supabase.from("usuario_autorizado").delete().eq("email", email);
  await supabase.from("perfil").update({ papel: null }).eq("email", email);
  revalidatePath("/admin");
}

export async function salvarConfigCobranca(f: FormData) {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("configuracao").upsert({
    chave: "cobranca",
    valor: { remetente_nome: txt(f, "remetente_nome"), remetente_email: txt(f, "remetente_email"), pix_padrao: txt(f, "pix_padrao") },
    atualizado_em: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

export async function salvarModeloMensagem(f: FormData) {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("modelo_mensagem").update({ assunto: txt(f, "assunto"), corpo: txt(f, "corpo")! }).eq("id", txt(f, "id")!);
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

export async function salvarContaBancaria(f: FormData) {
  const { supabase } = await exigirAdmin();
  const { data: conta, error } = await supabase.from("conta_bancaria").insert({
    titular_id: txt(f, "titular_id")!, banco: txt(f, "banco")!, agencia: txt(f, "agencia"), conta: txt(f, "conta"),
    chave_pix: txt(f, "chave_pix"), descricao: txt(f, "descricao"),
  }).select("id, titular_id").single();
  if (error) throw new Error(error.message);
  if (f.get("padrao") === "on") await supabase.from("proprietario").update({ conta_padrao_id: conta.id }).eq("pessoa_id", conta.titular_id);
  revalidatePath("/admin");
}

/** Dados de cobrança de cada beneficiário: quem assina a mensagem e a conta (com a chave PIX) informada ao locatário. */
export async function salvarCobrancaBeneficiario(f: FormData) {
  const { supabase } = await exigirAdmin();
  const { error } = await supabase.from("proprietario")
    .update({ remetente_nome: txt(f, "remetente_nome"), conta_padrao_id: txt(f, "conta_padrao_id") })
    .eq("id", txt(f, "id")!);
  if (error) redirect(`/admin?erro=${encodeURIComponent("Não foi possível salvar: " + error.message)}#cobranca`);
  revalidatePath("/admin");
  redirect(`/admin?ok=${encodeURIComponent("Dados de cobrança salvos.")}#cobranca`);
}
