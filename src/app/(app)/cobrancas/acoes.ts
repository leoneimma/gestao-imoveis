"use server";
import { revalidatePath } from "next/cache";
import { exigirLancar } from "@/lib/auth";
import { enviarEmail, enviarWhatsApp, emailAutomatico, whatsappAutomatico } from "@/lib/envio";

type Envio = {
  contrato_id: string; lancamentos: string[]; canal: "whatsapp" | "email";
  destinatario: string; assunto?: string; texto: string; automatico: boolean;
};

export async function registrarEnvio(e: Envio) {
  const { supabase } = await exigirLancar();
  let status: "aberto_manual" | "enviado" | "falhou" = "aberto_manual";
  let erro: string | null = null;
  if (e.automatico) {
    try {
      if (e.canal === "email" && emailAutomatico()) {
        const { data: cfg } = await supabase.from("configuracao").select("valor").eq("chave", "cobranca").maybeSingle();
        const de = (cfg?.valor as { remetente_email?: string } | null)?.remetente_email;
        if (!de) throw new Error("Configure o e-mail remetente em Administração.");
        await enviarEmail({ de, para: e.destinatario, assunto: e.assunto ?? "Cobrança", texto: e.texto });
      } else if (e.canal === "whatsapp" && whatsappAutomatico()) {
        await enviarWhatsApp({ para: e.destinatario, texto: e.texto });
      } else throw new Error("Envio automático não configurado.");
      status = "enviado";
    } catch (err) {
      status = "falhou";
      erro = (err as Error).message;
    }
  }
  await supabase.from("cobranca_envio").insert({
    contrato_id: e.contrato_id, lancamentos: e.lancamentos, canal: e.canal,
    destinatario: e.destinatario, assunto: e.assunto, texto: e.texto, status, erro,
  });
  revalidatePath("/cobrancas");
  return { status, erro };
}
