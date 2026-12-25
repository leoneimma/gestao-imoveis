// Faixas de numeração do ViaCEP ("até 94/95", "de 0096/97 a 1653/1654", "de 1655/1656 ao fim", "lado par").

/** true se o número cabe na faixa do complemento; sem faixa reconhecível, true. */
export function numeroNaFaixa(complemento: string, numero: number): boolean {
  const c = complemento.toLowerCase();
  if (/lado par/.test(c) && numero % 2 !== 0) return false;
  if (/lado [íi]mpar/.test(c) && numero % 2 === 0) return false;
  let m = c.match(/at[ée]\s+(\d+)(?:\/(\d+))?/);
  if (m) return numero <= Math.max(Number(m[1]), Number(m[2] ?? 0));
  m = c.match(/de\s+(\d+)(?:\/\d+)?\s+a[o]?\s+(\d+)(?:\/(\d+))?/);
  if (m) return numero >= Number(m[1]) && numero <= Math.max(Number(m[2]), Number(m[3] ?? 0));
  m = c.match(/de\s+(\d+)(?:\/\d+)?\s+ao\s+fim/);
  if (m) return numero >= Number(m[1]);
  return true;
}
