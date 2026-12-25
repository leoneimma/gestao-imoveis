// Coleta de índices econômicos no SGS do Banco Central.
// Documentação: https://dadosabertos.bcb.gov.br/dataset/ (API bcdata.sgs)

export type PontoIndice = { competencia: string; variacao: number };

const dd = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

export async function buscarSerieSGS(serie: number, inicio: string, fim: string): Promise<PontoIndice[]> {
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados?formato=json&dataInicial=${dd(inicio)}&dataFinal=${dd(fim)}`;
  const r = await fetch(url, { cache: "no-store", headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(`SGS ${serie}: HTTP ${r.status}`);
  const json = (await r.json()) as { data: string; valor: string }[];
  return json.map((p) => {
    const [d, m, y] = p.data.split("/");
    return { competencia: `${y}-${m}-01`, variacao: Number(p.valor.replace(",", ".")) };
    void d;
  });
}
