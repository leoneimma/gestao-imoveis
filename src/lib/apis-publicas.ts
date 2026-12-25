// CEP (ViaCEP, com BrasilAPI como alternativa), municípios (IBGE) e CNPJ (BrasilAPI).

export type Endereco = {
  cep: string;
  logradouro: string;
  bairro: string;
  municipio_nome: string;
  uf: string;
  municipio_ibge: number | null;
};

export async function buscarCep(cep: string): Promise<Endereco | null> {
  const n = cep.replace(/\D/g, "");
  if (n.length !== 8) return null;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${n}/json/`, { cache: "force-cache" });
    if (r.ok) {
      const j = await r.json();
      if (!j.erro)
        return {
          cep: n,
          logradouro: j.logradouro ?? "",
          bairro: j.bairro ?? "",
          municipio_nome: j.localidade ?? "",
          uf: j.uf ?? "",
          municipio_ibge: j.ibge ? Number(j.ibge) : null,
        };
    }
  } catch {}
  try {
    const r = await fetch(`https://brasilapi.com.br/api/cep/v2/${n}`, { cache: "force-cache" });
    if (r.ok) {
      const j = await r.json();
      return {
        cep: n,
        logradouro: j.street ?? "",
        bairro: j.neighborhood ?? "",
        municipio_nome: j.city ?? "",
        uf: j.state ?? "",
        municipio_ibge: null,
      };
    }
  } catch {}
  return null;
}

/** CEPs de um logradouro (ViaCEP). Pode haver vários, por faixa de numeração ou bairro. */
export async function buscarCepPorEndereco(uf: string, cidade: string, logradouro: string) {
  const rua = logradouro
    .replace(/^(rua|r\.|avenida|av\.?|travessa|tv\.|trav\.|alameda|al\.|estrada|rodovia|praça|pça\.?|largo)\s+/i, "")
    .trim();
  if (uf.trim().length !== 2 || cidade.trim().length < 3 || rua.length < 3) return [];
  const url = `https://viacep.com.br/ws/${encodeURIComponent(uf.trim())}/${encodeURIComponent(cidade.trim())}/${encodeURIComponent(rua)}/json/`;
  try {
    const r = await fetch(url, { cache: "force-cache" });
    if (!r.ok) return [];
    const j = await r.json();
    if (!Array.isArray(j)) return [];
    return j.slice(0, 30).map((e: Record<string, string>) => ({
      cep: (e.cep ?? "").replace(/\D/g, ""),
      logradouro: e.logradouro ?? "",
      complemento: e.complemento ?? "",
      bairro: e.bairro ?? "",
      municipio_nome: e.localidade ?? "",
      uf: e.uf ?? "",
      municipio_ibge: e.ibge ? Number(e.ibge) : null,
    }));
  } catch {
    return [];
  }
}

export async function buscarCnpj(cnpj: string) {
  const n = cnpj.replace(/\D/g, "");
  if (n.length !== 14) return null;
  const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${n}`, { cache: "force-cache" });
  if (!r.ok) return null;
  const j = await r.json();
  return {
    nome: j.razao_social as string,
    cep: String(j.cep ?? ""),
    logradouro: `${j.descricao_tipo_de_logradouro ?? ""} ${j.logradouro ?? ""}`.trim(),
    numero: j.numero as string,
    complemento: j.complemento as string,
    bairro: j.bairro as string,
    municipio_nome: j.municipio as string,
    uf: j.uf as string,
    municipio_ibge: j.codigo_municipio_ibge ? Number(j.codigo_municipio_ibge) : null,
    email: j.email as string | null,
  };
}

export async function municipiosUF(uf: string) {
  const r = await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios`, {
    cache: "force-cache",
  });
  if (!r.ok) return [];
  const j = (await r.json()) as { id: number; nome: string }[];
  return j.map((m) => ({ codigo_ibge: m.id, nome: m.nome, uf }));
}
