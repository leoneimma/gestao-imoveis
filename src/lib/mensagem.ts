import { moeda, competencia as fmtComp, data as fmtData } from "./format.ts";

export type ItemCobranca = { conta: string; valor: number; competencia: string; vencimento: string };

export function preencher(modelo: string, vars: Record<string, string>) {
  return modelo.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}

export function montarCobranca(params: {
  modelo: string;
  assunto?: string | null;
  nome: string;
  unidade: string;
  itens: ItemCobranca[];
  pix?: string;
  remetente?: string;
  nomesContas: Record<string, string>;
}) {
  const comps = [...new Set(params.itens.map((i) => i.competencia))].sort();
  const multi = comps.length > 1;
  const linhas = params.itens.map(
    (i) => `- ${params.nomesContas[i.conta] ?? i.conta}${multi ? ` (${fmtComp(i.competencia)})` : ""}: ${moeda(i.valor)}`,
  );
  const total = params.itens.reduce((s, i) => s + Number(i.valor), 0);
  const venc = params.itens.map((i) => i.vencimento).sort()[0];
  const vars = {
    nome: params.nome,
    unidade: params.unidade,
    competencia: comps.map(fmtComp).join(", "),
    itens: linhas.join("\n"),
    total: moeda(total),
    vencimento: fmtData(venc),
    pix: params.pix ?? "",
    remetente: params.remetente ?? "",
  };
  return {
    texto: preencher(params.modelo, vars),
    assunto: params.assunto ? preencher(params.assunto, vars) : undefined,
    total,
  };
}

export function linkWhatsApp(numero: string, texto: string) {
  const n = numero.replace(/\D/g, "");
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

export function linkEmail(para: string, assunto: string, corpo: string) {
  return `mailto:${para}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`;
}
