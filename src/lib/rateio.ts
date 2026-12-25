/**
 * Divide um valor em centavos proporcionalmente aos pesos (área, percentual...),
 * pelo método do maior resto: a soma das partes é sempre exatamente o valor.
 */
export function ratear(valor: number, pesos: number[]): number[] {
  const total = pesos.reduce((s, p) => s + (p > 0 ? p : 0), 0);
  if (!pesos.length || total <= 0) return pesos.map(() => 0);
  const centavos = Math.round(valor * 100);
  const brutos = pesos.map((p) => (centavos * (p > 0 ? p : 0)) / total);
  const partes = brutos.map(Math.floor);
  let falta = centavos - partes.reduce((s, p) => s + p, 0);
  const ordem = brutos.map((b, i) => ({ i, resto: b - Math.floor(b) })).sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (let k = 0; falta > 0; k = (k + 1) % ordem.length, falta--) partes[ordem[k].i]++;
  return partes.map((c) => c / 100);
}

/** Área usada no rateio: a total, ou a privativa quando a total não foi informada. */
export const areaRateio = (u: { area_total_m2: number | null; area_privativa_m2: number | null }) =>
  Number(u.area_total_m2 ?? u.area_privativa_m2 ?? 0);
