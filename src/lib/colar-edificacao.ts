import { identificarPessoa, nomeProprio } from "./colar-pessoa.ts";

export type DadosEdificacao = {
  nome?: string; tipo?: string; observacao?: string;
  cep?: string; logradouro?: string; numero?: string; complemento?: string; bairro?: string; municipio_nome?: string; uf?: string;
};

const PREDIO = /\b(edif[íi]cio|ed\.|pr[ée]dio|condom[íi]nio|centro comercial|galeria|shopping|residencial|torre|bloco)\s+([^,;\n]+)/i;

/** Lê um texto colado (escritura, matrícula, anúncio, e-mail) e separa nome, tipo e endereço da edificação. */
export function identificarEdificacao(texto: string): { dados: DadosEdificacao; sobra: string[] } {
  const d: DadosEdificacao = {};
  const linhas = texto.split(/\n+/).map((l) => l.trim()).filter(Boolean);

  // Rótulos explícitos ("Nome: ...", "Tipo: ...").
  const rotulo = (re: RegExp) => { for (const l of linhas) { const m = l.match(re); if (m) return m[1].trim(); } };
  const nomeRot = rotulo(/^(?:nome|edifica[çc][ãa]o|pr[ée]dio|im[óo]vel)\s*[:\-–]\s*(.+)$/i);
  const tipoRot = rotulo(/^tipo\s*[:\-–]\s*(.+)$/i);

  // Tipo pelo uso.
  const uso = (tipoRot ?? texto).toLowerCase();
  if (/misto|comercial e residencial|residencial e comercial/.test(uso)) d.tipo = "misto";
  else if (/comercial|salas?\b|escrit[óo]rio|loja/.test(uso)) d.tipo = "comercial";
  else if (/residencial|apartamento|casa\b/.test(uso)) d.tipo = "residencial";
  else if (tipoRot) d.tipo = tipoRot.toLowerCase();

  // Nome: rótulo, "Edifício X", ou primeira linha que não seja endereço.
  const pr = texto.match(PREDIO);
  if (nomeRot) d.nome = nomeRot;
  else if (pr) d.nome = nomeProprio(`${pr[1]} ${pr[2]}`.replace(/^ed\./i, "Edifício").trim()).replace(/\b(\d+)\b/g, "$1");

  // Endereço: reaproveita o leitor de pessoas, que já conhece logradouro, número, bairro, cidade/UF e CEP.
  const textoEnd = texto.replace(PREDIO, " ");
  const { dados: p, sobra } = identificarPessoa(textoEnd);
  for (const k of ["cep", "logradouro", "numero", "complemento", "bairro", "municipio_nome", "uf"] as const) if (p[k]) d[k] = p[k];
  if (!d.nome && linhas.length > 1 && !/\d{5}-?\d{3}|^(rua|av|avenida|travessa)\b/i.test(linhas[0])) d.nome = linhas[0].replace(/[,;.]+$/, "");

  // O leitor de pessoas pode tomar o nome do prédio como nome de pessoa; isso não é sobra.
  const resto = sobra.filter((s) => !d.nome || !d.nome.toLowerCase().includes(s.toLowerCase()));
  return { dados: d, sobra: resto };
}
