"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase-server";
import { COOKIE_EDIF, UMA_EDIF_ANO } from "@/lib/edificacao-atual";

export async function sair() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}

/** Guarda o imóvel escolhido no menu; todas as telas passam a mostrar só ele. */
export async function escolherEdificacao(id: string) {
  const valor = /^[0-9a-f-]{36}$/i.test(id) ? id : "";
  (await cookies()).set(COOKIE_EDIF, valor, { path: "/", maxAge: UMA_EDIF_ANO, sameSite: "lax" });
  revalidatePath("/", "layout");
}
