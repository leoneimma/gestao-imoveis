// Conferências da rotina diária (/api/cron/indices), separadas para poderem ser testadas.

/** Variáveis sem as quais a rotina não funciona. Devolve os nomes das que faltam. */
export function variaveisFaltando(env: Record<string, string | undefined>): string[] {
  return ["CRON_SECRET", "SUPABASE_SECRET_KEY", "NEXT_PUBLIC_SUPABASE_URL"].filter((n) => !env[n]?.trim());
}

/** Sem segredo cadastrado, ninguém é autorizado (antes, "Bearer undefined" passava). */
export function autorizado(cabecalho: string | null, segredo: string | undefined): boolean {
  return !!segredo?.trim() && cabecalho === `Bearer ${segredo}`;
}

/** A busca só deu certo se houve algum índice e nenhum terminou em erro. */
export function buscaCompleta(resumo: Record<string, number | string>): boolean {
  const r = Object.values(resumo);
  return r.length > 0 && r.every((v) => typeof v === "number");
}
