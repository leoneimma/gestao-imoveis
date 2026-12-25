"use server";
import { revalidatePath } from "next/cache";
import { exigirLancar } from "@/lib/auth";
import { atualizarIndicesBCB } from "@/lib/indices-db";
import { txt, num } from "@/lib/form";

export async function atualizarBCB(f: FormData) {
  const { supabase } = await exigirLancar();
  const inicio = `${txt(f, "desde") ?? "2018-01"}-01`;
  await atualizarIndicesBCB(supabase, inicio);
  revalidatePath("/indices");
}

export async function lancarIndiceManual(f: FormData) {
  const { supabase } = await exigirLancar();
  const { error } = await supabase.from("indice_valor").upsert({
    indice: txt(f, "indice")!, competencia: `${txt(f, "competencia")!}-01`, variacao: num(f, "variacao")!, fonte: txt(f, "fonte") ?? "manual",
  }, { onConflict: "indice,competencia" });
  if (error) throw new Error(error.message);
  revalidatePath("/indices");
}

/** Cola várias linhas "MM/AAAA;variação" de uma vez (ex.: série do IVAR copiada do portal FGV). */
export async function colarSerie(f: FormData) {
  const { supabase } = await exigirLancar();
  const indice = txt(f, "indice")!;
  const linhas = (txt(f, "dados") ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const regs = linhas.flatMap((l) => {
    const m = l.match(/^(\d{1,2})[/-](\d{4})[\s;,\t]+(-?[\d.,]+)/);
    if (!m) return [];
    const v = Number(m[3].replace(",", "."));
    return [{ indice, competencia: `${m[2]}-${m[1].padStart(2, "0")}-01`, variacao: v, fonte: "manual" }];
  });
  if (regs.length) {
    const { error } = await supabase.from("indice_valor").upsert(regs, { onConflict: "indice,competencia" });
    if (error) throw new Error(error.message);
  }
  revalidatePath("/indices");
}
