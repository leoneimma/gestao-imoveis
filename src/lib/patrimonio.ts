// Regras e rótulos do cadastro patrimonial (sem dependências, para poder testar).

export const CLASSIFICACOES: Record<string, string> = {
  casa: "Casa", apartamento: "Apartamento", predio: "Prédio", sala: "Sala ou conjunto", terreno: "Terreno",
  terra_nua: "Terra nua (rural)", construcao: "Construção", outro: "Outro",
};
export const SITUACOES: Record<string, string> = {
  proprio: "Próprio", em_regularizacao: "Em regularização", em_inventario: "Em inventário", vendido: "Vendido",
};
export const DIREITOS: Record<string, string> = { plena: "Propriedade plena", nua: "Nua-propriedade", usufruto: "Usufruto" };
export const PAPEIS_ATO: Record<string, string> = {
  transmitente: "Transmitente", adquirente: "Adquirente", credor: "Credor", devedor: "Devedor", usufrutuario: "Usufrutuário", interessado: "Interessado",
};
export const MOEDAS = ["R$", "CR$", "Cr$", "NCz$", "Cz$"];
export const LIMITE_PDF = 50 * 1024 * 1024;

/** "12345" → "12.345" */
export const numeroRegistro = (n: string) => n.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const nomeRegistro = (r: { tipo: string; numero: string }) => `${r.tipo === "transcricao" ? "Transcrição" : "Matrícula"} ${numeroRegistro(r.numero)}`;
export const codigoAto = (a: { tipo: string; numero: number }) => (a.tipo === "T" ? "Transcrição" : `${a.tipo}-${a.numero}`);

/** Valor na moeda da época do ato. */
export const valorAto = (v: number | string | null | undefined, moeda = "R$") =>
  v === null || v === undefined || v === "" ? "" : `${moeda} ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const mdc = (a: number, b: number): number => (b ? mdc(b, a % b) : a);

/** Lê "1/3", "33,5%" ou "50" e devolve a fração exata já simplificada; null quando inválida. */
export function lerFracao(s: string): { num: number; den: number } | null {
  const t = s.trim().replace(/\s|%/g, "");
  let num: number, den: number;
  const f = /^(\d{1,9})\/(\d{1,9})$/.exec(t);
  if (f) { num = Number(f[1]); den = Number(f[2]); }
  else {
    const p = /^(\d{1,3})(?:[.,](\d{1,6}))?$/.exec(t);
    if (!p) return null;
    const casas = p[2]?.length ?? 0;
    num = Number(p[1] + (p[2] ?? "")); den = 100 * 10 ** casas;
  }
  if (!num || !den || num > den) return null;
  const m = mdc(num, den);
  return { num: num / m, den: den / m };
}

/** Soma exata de frações; true quando dá o inteiro. */
export function somaInteiro(fr: { fracao_num: number; fracao_den: number }[]): boolean {
  let n = BigInt(0), d = BigInt(1);
  for (const f of fr) { n = n * BigInt(f.fracao_den) + BigInt(f.fracao_num) * d; d *= BigInt(f.fracao_den); }
  return n === d;
}

/** "1/3 (33,33%)" ou só "65%", quando a porcentagem é exata em duas casas. */
export function mostrarFracao(num: number, den: number): string {
  const p = (100 * num) / den;
  const txt = `${p.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
  return Number.isInteger(Math.round(p * 1e8) / 1e6) ? txt : `${num}/${den} (${txt})`;
}

/** Tira do nome do arquivo o número e o tipo do registro ("Mat 12.345 - ....pdf", "Transcricao 67.890 ...", "matricula_12345.pdf"). */
export function registroDoArquivo(nome: string): { numero: string; tipo: "matricula" | "transcricao" | null } | null {
  const m = /(?:^|[^\d.])(\d{1,3}(?:\.\d{3})+|\d{4,6})(?![\d.]*\d)/.exec(nome.replace(/\.pdf$/i, ""));
  if (!m) return null;
  const tipo = /transcri/i.test(nome) ? "transcricao" : /\bmat|matr[ií]cula/i.test(nome) ? "matricula" : null;
  return { numero: m[1].replace(/\D/g, ""), tipo };
}

type RegistroChave = { id: string; numero: string; tipo: string };
/** Acha o registro do arquivo; null quando não há ou quando a escolha seria ambígua. */
export function acharRegistro<R extends RegistroChave>(nome: string, registros: R[]): R | null {
  const a = registroDoArquivo(nome);
  if (!a) return null;
  const c = registros.filter((r) => r.numero === a.numero && (!a.tipo || r.tipo === a.tipo));
  return c.length === 1 ? c[0] : null;
}
