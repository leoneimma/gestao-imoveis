const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const moeda = (v: number | string | null | undefined) =>
  v === null || v === undefined || v === "" ? "" : brl.format(Number(v));

export const data = (d: string | null | undefined) => {
  if (!d) return "";
  const [y, m, dd] = d.slice(0, 10).split("-");
  return `${dd}/${m}/${y}`;
};

export const competencia = (d: string | null | undefined) => {
  if (!d) return "";
  const [y, m] = d.slice(0, 10).split("-");
  return `${m}/${y}`;
};

/** Número no padrão brasileiro (vírgula decimal, ponto de milhar), com até `casas` decimais. */
export const numero = (v: number | string | null | undefined, casas = 2, minimo = 0) =>
  v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? ""
    : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: minimo, maximumFractionDigits: casas });

/** Valor para preencher um campo de digitação: vírgula decimal e sem ponto de milhar (ex.: 1234,5). */
export const paraCampo = (v: unknown) =>
  v === null || v === undefined || v === "" ? "" : Number.isFinite(Number(v)) ? String(Number(v)).replace(".", ",") : String(v);

export const pct = (v: number | string | null | undefined, casas = 2) =>
  v === null || v === undefined ? "" : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;

/** Primeiro dia do mês, no formato AAAA-MM-01. */
export const inicioMes = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;

/** Data de hoje no Brasil, como AAAA-MM-DD. */
export const hojeBrasil = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

export const addMeses = (iso: string, n: number) => {
  const [y, m] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-01`;
};

export const LABEL_SITUACAO: Record<string, string> = {
  alugada: "Alugada",
  vaga: "Vaga",
  uso_proprietario: "Uso do proprietário",
  temporada: "Temporada",
  reforma: "Em reforma",
};

export const LABEL_STATUS_CONTRATO: Record<string, string> = {
  minuta: "Minuta",
  ativo: "Ativo",
  em_desocupacao: "Em desocupação",
  encerrado: "Encerrado",
};

/** Junta nomes em português: "A", "A e B", "A, B e C". */
export const juntarNomes = (nomes: string[]) =>
  nomes.length <= 1 ? (nomes[0] ?? "") : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;

type ParteNome = { papel: string; principal?: boolean | null; pessoa: { nome: string } | null };
/** Nomes de todos os locatários de um contrato, com o principal primeiro. */
export const nomesLocatarios = (partes: ParteNome[] | null | undefined) =>
  juntarNomes(
    (partes ?? [])
      .filter((p) => p.papel === "locatario" && p.pessoa)
      .sort((a, b) => Number(b.principal ?? false) - Number(a.principal ?? false))
      .map((p) => p.pessoa!.nome),
  );

/**
 * CPF como 000.000.000-00 e CNPJ como 00.000.000/0000-00. Aceita com ou sem pontuação e
 * também o número incompleto, para a máscara enquanto se digita. Até 11 algarismos é CPF.
 */
export const cpfCnpj = (v: string | null | undefined) => {
  const n = (v ?? "").replace(/\D/g, "").slice(0, 14);
  const partes = n.length <= 11
    ? [n.slice(0, 3), n.slice(3, 6), n.slice(6, 9), n.slice(9)]
    : [n.slice(0, 2), n.slice(2, 5), n.slice(5, 8), n.slice(8, 12), n.slice(12)];
  const antes = n.length <= 11 ? ["", ".", ".", "-"] : ["", ".", ".", "/", "-"];
  return partes.map((p, i) => (p ? antes[i] + p : "")).join("");
};
