// Alugado ou não: sempre deduzido dos contratos, nunca marcado à mão.
export type ContratoVigencia = { status: string; inicio: string; fim: string | null; prorrogacao_automatica: boolean };
/** Colunas do contrato que `emVigor` precisa. */
export const VIGENCIA = "status, inicio, fim, prorrogacao_automatica";

export const hojeISO = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/** Contrato ativo (ou em desocupação), já iniciado e não vencido. Com prorrogação automática, continua valendo depois do fim. */
export function emVigor(c: ContratoVigencia, hoje = hojeISO()) {
  return ["ativo", "em_desocupacao"].includes(c.status) && c.inicio <= hoje && (!c.fim || c.prorrogacao_automatica || c.fim >= hoje);
}

/** Situação da sala/apt: "alugada" vem do contrato; sem contrato em vigor, uma "alugada" gravada antes vale como vaga. */
export function situacaoSala(gravada: string, contratos: ContratoVigencia[], hoje = hojeISO()) {
  if (contratos.some((c) => emVigor(c, hoje))) return "alugada";
  return gravada === "alugada" ? "vaga" : gravada;
}

/** Contratos de uma sala lidos com `contrato_unidade(contrato:contrato_id(...))`. */
export const contratosDaSala = (l: unknown) => ((l ?? []) as { contrato: ContratoVigencia | null }[]).flatMap((x) => x.contrato ?? []);
