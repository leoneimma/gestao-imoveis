import { cookies } from "next/headers";

/** Cookie que guarda, no aparelho, a imóvel escolhido no menu ("" = todas). */
export const COOKIE_EDIF = "edif";
export const UMA_EDIF_ANO = 60 * 60 * 24 * 365;

/** Id do imóvel escolhido no menu lateral, ou "" quando são todas (ou o valor guardado não existe mais). */
export async function edificacaoAtual(edificacoes?: { id: string }[] | null): Promise<string> {
  const v = (await cookies()).get(COOKIE_EDIF)?.value ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(v)) return "";
  if (edificacoes && !edificacoes.some((e) => e.id === v)) return "";
  return v;
}
