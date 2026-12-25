const TIPOS = /^(rua|r|avenida|av|travessa|tv|alameda|praca|estrada|rodovia|largo|beco)$/;
const LIGACOES = /^(de|da|do|das|dos|e)$/;

/**
 * Codinome do imóvel: duas letras da rua e o número do prédio com quatro algarismos.
 * Rua de uma palavra só usa as duas primeiras letras. Sem número, vale 0000.
 * Devolve null quando a rua ou o número não cabem na regra.
 */
export function codinomeImovel(logradouro?: string | null, numero?: string | null): string | null {
  const palavras = (logradouro ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z]+/).filter(Boolean)
    .filter((p, i) => !LIGACOES.test(p) && !(i === 0 && TIPOS.test(p)));
  const letras = palavras.length > 1 ? palavras[0][0] + palavras[1][0] : (palavras[0] ?? "").slice(0, 2);
  const algarismos = ((numero ?? "").replace(/\./g, "").match(/\d+/)?.[0] ?? "").replace(/^0+/, "").padStart(4, "0");
  return letras.length === 2 && algarismos.length === 4 ? letras.toUpperCase() + algarismos : null;
}

/** Usa o codinome digitado ou, se o campo vier vazio, monta um com o endereço. */
export function definirCodinome(digitado: string | null, logradouro: string | null, numero: string | null): { codinome: string } | { erro: string } {
  const codinome = digitado ? digitado.replace(/\s/g, "").toUpperCase() : codinomeImovel(logradouro, numero);
  if (!codinome) return { erro: "Não consegui montar o codinome com esse endereço. Informe a rua ou digite o codinome: duas letras e quatro números, como FA0095." };
  if (!/^[A-Z]{2}[0-9]{4}$/.test(codinome)) return { erro: `O codinome ${codinome} não serve. Use duas letras e quatro números, como FA0095.` };
  return { codinome };
}

export const codinomeRepetido = (codinome: string) =>
  `Já existe um imóvel com o codinome ${codinome}. Se for o mesmo prédio, cadastre a sala/apt dentro dele. Se for outro, digite um codinome diferente.`;
