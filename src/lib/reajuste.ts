// Cálculo de reajuste anual por índices econômicos.
// Regra dos contratos: acumulado dos 12 meses anteriores ao mês da data-base,
// pelo maior índice (ou média) da lista; deflação não reduz o aluguel.

export type SerieMensal = Record<string, number>; // "AAAA-MM-01" -> variação % no mês

export type ResultadoReajuste = {
  janelaInicio: string;
  janelaFim: string;
  apuracao: Record<string, number | null>; // % acumulado por índice (null = meses faltando)
  faltando: Record<string, string[]>;
  indiceAplicado: string | null;
  percentual: number;
  valorAnterior: number;
  valorNovo: number;
};

const mesISO = (y: number, m: number) => {
  const t = new Date(Date.UTC(y, m - 1, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-01`;
};

/** Meses da janela: os `meses` meses imediatamente anteriores ao mês da data-base. */
export function janela(dataBase: string, meses = 12): string[] {
  const [y, m] = dataBase.split("-").map(Number);
  const out: string[] = [];
  for (let i = meses; i >= 1; i--) out.push(mesISO(y, m - i));
  return out;
}

export function acumulado(serie: SerieMensal, mesesJanela: string[]) {
  const faltando = mesesJanela.filter((m) => serie[m] === undefined);
  if (faltando.length) return { valor: null, faltando };
  const fator = mesesJanela.reduce((f, m) => f * (1 + serie[m] / 100), 1);
  return { valor: Math.round((fator - 1) * 1e6) / 1e4, faltando };
}

export function calcularReajuste(params: {
  dataBase: string;
  valorAnterior: number;
  indices: string[];
  series: Record<string, SerieMensal>;
  criterio?: "maior" | "media" | "unico";
  permitirNegativo?: boolean;
  meses?: number;
}): ResultadoReajuste {
  const { dataBase, valorAnterior, indices, series } = params;
  const criterio = params.criterio ?? "maior";
  const meses = janela(dataBase, params.meses ?? 12);
  const apuracao: Record<string, number | null> = {};
  const faltando: Record<string, string[]> = {};
  for (const idx of indices) {
    const r = acumulado(series[idx] ?? {}, meses);
    apuracao[idx] = r.valor;
    if (r.faltando.length) faltando[idx] = r.faltando;
  }
  const validos = Object.entries(apuracao).filter(([, v]) => v !== null) as [string, number][];
  let indiceAplicado: string | null = null;
  let percentual = 0;
  if (validos.length) {
    if (criterio === "media") {
      percentual = validos.reduce((s, [, v]) => s + v, 0) / validos.length;
      indiceAplicado = "MEDIA";
    } else {
      const [k, v] = validos.reduce((a, b) => (b[1] > a[1] ? b : a));
      indiceAplicado = k;
      percentual = v;
    }
  }
  if (!params.permitirNegativo && percentual < 0) percentual = 0;
  percentual = Math.round(percentual * 1e4) / 1e4;
  const valorNovo = Math.round(valorAnterior * (1 + percentual / 100) * 100) / 100;
  return {
    janelaInicio: meses[0],
    janelaFim: meses[meses.length - 1],
    apuracao,
    faltando,
    indiceAplicado,
    percentual,
    valorAnterior,
    valorNovo,
  };
}

/** Próximas datas-base (aniversários) a partir do início do contrato. */
export function datasBase(inicio: string, mesBase: number | null, ate: string, periodicidade = 12): string[] {
  const [yi, mi] = inicio.split("-").map(Number);
  const mes = mesBase ?? mi;
  let y = yi + (mes <= mi ? 1 : 0);
  if (periodicidade !== 12) y = yi;
  const out: string[] = [];
  let atual = mesISO(y, mes);
  if (periodicidade !== 12) atual = mesISO(yi, mi + periodicidade);
  while (atual <= ate) {
    out.push(atual);
    const [ay, am] = atual.split("-").map(Number);
    atual = mesISO(ay, am + periodicidade);
  }
  return out;
}

/** Encargos de atraso: multa + juros ao mês (compostos e pro rata dia) + correção informada. */
export function encargosAtraso(params: {
  valor: number;
  vencimento: string;
  dataCalculo: string;
  multaPct: number;
  jurosMesPct: number;
  compostos: boolean;
  correcaoPct?: number; // correção monetária acumulada no período, em %
}) {
  const v = new Date(params.vencimento + "T00:00:00Z").getTime();
  const c = new Date(params.dataCalculo + "T00:00:00Z").getTime();
  const dias = Math.max(0, Math.round((c - v) / 86400000));
  if (dias === 0) return { dias, correcao: 0, multa: 0, juros: 0, total: params.valor };
  const correcao = Math.round(params.valor * ((params.correcaoPct ?? 0) / 100) * 100) / 100;
  const base = params.valor + correcao;
  const meses = dias / 30;
  const j = params.jurosMesPct / 100;
  const juros = Math.round(base * (params.compostos ? Math.pow(1 + j, meses) - 1 : j * meses) * 100) / 100;
  const multa = Math.round(base * (params.multaPct / 100) * 100) / 100;
  return { dias, correcao, multa, juros, total: Math.round((base + multa + juros) * 100) / 100 };
}
