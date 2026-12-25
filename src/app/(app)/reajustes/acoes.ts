"use server";
import { revalidatePath } from "next/cache";
import { exigirLancar } from "@/lib/auth";
import { txt, num } from "@/lib/form";

/** Grava o reajuste. Se `aplicar`, cria o novo valor de aluguel a partir da data escolhida. */
export async function registrarReajuste(f: FormData) {
  const { supabase } = await exigirLancar();
  const contrato_id = txt(f, "contrato_id")!;
  const acao = txt(f, "acao") as "calculado" | "comunicado" | "aplicado" | "dispensado";
  const data_base = txt(f, "data_base")!;
  const valor_novo = num(f, "valor_novo")!;
  const aplicarEm = txt(f, "aplicar_em") ?? data_base;
  const reg = {
    contrato_id, data_base,
    janela_inicio: txt(f, "janela_inicio")!, janela_fim: txt(f, "janela_fim")!,
    apuracao: JSON.parse(txt(f, "apuracao") ?? "{}"),
    indice_aplicado: txt(f, "indice_aplicado"),
    percentual: num(f, "percentual") ?? 0,
    valor_anterior: num(f, "valor_anterior")!,
    valor_novo,
    status: acao,
    comunicado_em: acao === "comunicado" ? new Date().toISOString().slice(0, 10) : null,
    aplicado_em: acao === "aplicado" ? aplicarEm : null,
    observacao: txt(f, "observacao"),
  };
  const { data: r, error } = await supabase.from("reajuste").upsert(reg, { onConflict: "contrato_id,data_base" }).select("id").single();
  if (error) throw new Error(error.message);

  if (acao === "aplicado") {
    const dia = new Date(aplicarEm + "T00:00:00Z");
    dia.setUTCDate(dia.getUTCDate() - 1);
    await supabase.from("contrato_valor").update({ vigencia_fim: dia.toISOString().slice(0, 10) })
      .eq("contrato_id", contrato_id).eq("conta", "ALUGUEL").is("vigencia_fim", null).lt("vigencia_inicio", aplicarEm);
    const ins = await supabase.from("contrato_valor").insert({
      contrato_id, conta: "ALUGUEL", valor: valor_novo, vigencia_inicio: aplicarEm, motivo: "reajuste", reajuste_id: r.id,
      observacao: `Reajuste data-base ${data_base.slice(5, 7)}/${data_base.slice(0, 4)}`,
    });
    if (ins.error) throw new Error(ins.error.message);
  }
  revalidatePath("/reajustes");
  revalidatePath(`/contratos/${contrato_id}`);
}
