"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirLancar } from "@/lib/auth";
import { txt, num } from "@/lib/form";

export async function salvarReserva(f: FormData) {
  const { supabase } = await exigirLancar();
  const { error } = await supabase.from("reserva_temporada").insert({
    unidade_id: txt(f, "unidade_id")!, plataforma: txt(f, "plataforma"), hospede: txt(f, "hospede"),
    checkin: txt(f, "checkin")!, checkout: txt(f, "checkout")!, valor_bruto: num(f, "valor_bruto")!,
    taxas: num(f, "taxas") ?? 0, data_recebimento: txt(f, "data_recebimento"), observacao: txt(f, "observacao"),
  });
  if (error) redirect(`/temporada?erro=${encodeURIComponent("Não foi possível lançar a reserva: " + error.message)}`);
  revalidatePath("/temporada");
  redirect(`/temporada?ok=${encodeURIComponent("Reserva lançada.")}`);
}
