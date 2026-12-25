// Identifica os dados de uma pessoa num texto colado (qualificação de contrato,
// ficha com rótulos "Nome: ...", assinatura de e-mail etc.).

export type DadosPessoa = {
  tipo?: "PF" | "PJ";
  nome?: string;
  nome_curto?: string;
  documento?: string;
  rg?: string;
  nacionalidade?: string;
  estado_civil?: string;
  profissao?: string;
  filiacao_1?: string;
  filiacao_2?: string;
  email?: string;
  whatsapp?: string;
  telefone?: string;
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  municipio_nome?: string;
  uf?: string;
};

export type Identificacao = { dados: DadosPessoa; sobra: string[] };

const UFS = "AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO";
const TIPOS_LOGRADOURO = "Rua|R\\.|Avenida|Av\\.?|Travessa|Tv\\.|Trav\\.|Alameda|Al\\.|Estrada|Estr\\.|Rodovia|Rod\\.|Praça|Pça\\.?|Largo|Beco|Servidão|Via|Linha|Rua";
const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e", "di", "du", "van", "von"]);

const digitos = (s: string) => s.replace(/\D/g, "");
const limpa = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s,;:.\-–]+|[\s,;:.\-–]+$/g, "").trim();

/** "FULANO DE TAL" -> "Fulano de Tal". Mantém o texto se já tiver minúsculas. */
export function nomeProprio(s: string) {
  const t = limpa(s);
  if (t !== t.toUpperCase()) return t;
  return t.toLowerCase().split(" ").map((p, i) => (i > 0 && PARTICULAS.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(" ");
}

/** "Ana Lima e de José da Costa e Silva" -> os dois nomes. O "e" de um sobrenome não separa. */
function separarFiliacao(s: string): string[] {
  const t = limpa(s).replace(/^de\s+/i, "");
  const porDe = t.split(/\s+e\s+de\s+/i);
  if (porDe.length === 2) return porDe.map(nomeProprio);
  const i = t.toLowerCase().lastIndexOf(" e ");
  const segundo = i > 0 ? t.slice(i + 3).trim() : "";
  return (segundo.includes(" ") ? [t.slice(0, i), segundo] : [t]).map(nomeProprio);
}

function cpfValido(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1+$/.test(cpf)) return false;
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(cpf[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(cpf[9]) && dv(10) === Number(cpf[10]);
}

const ROTULOS: [RegExp, keyof DadosPessoa | "endereco" | "cidade_uf" | "fone" | "cpf" | "cnpj" | "filiacao"][] = [
  [/^(nome( completo)?|locat[áa]ri[oa]|locador[a]?|fiador[a]?|raz[ãa]o social|contratante|contratad[oa])$/i, "nome"],
  [/^(cpf( ?\/ ?mf)?)$/i, "cpf"],
  [/^(cnpj( ?\/ ?mf)?)$/i, "cnpj"],
  [/^(cpf ?\/ ?cnpj|documento)$/i, "documento"],
  [/^(rg|identidade|carteira de identidade|c\.?i\.?)$/i, "rg"],
  [/^(nacionalidade)$/i, "nacionalidade"],
  [/^(estado civil)$/i, "estado_civil"],
  [/^(profiss[ãa]o|ocupa[çc][ãa]o)$/i, "profissao"],
  [/^(filia[çc][ãa]o|filh[oa] de)$/i, "filiacao"],
  [/^(m[ãa]e|nome da m[ãa]e|filia[çc][ãa]o 1)$/i, "filiacao_1"],
  [/^(pai|nome do pai|filia[çc][ãa]o 2)$/i, "filiacao_2"],
  [/^(e-?mail|correio eletr[ôo]nico)$/i, "email"],
  [/^(whats(app)?|celular|cel\.?|telefone|fone|tel\.?|contato)$/i, "fone"],
  [/^(endere[çc]o( residencial| comercial)?|resid[êe]ncia|logradouro)$/i, "endereco"],
  [/^(n[úu]mero|n[º°o])$/i, "numero"],
  [/^(complemento)$/i, "complemento"],
  [/^(bairro)$/i, "bairro"],
  [/^(cidade|munic[íi]pio)$/i, "municipio_nome"],
  [/^(uf|estado)$/i, "uf"],
  [/^(cep)$/i, "cep"],
];

/** Identifica os campos de uma pessoa num texto livre. */
export function identificarPessoa(texto: string): Identificacao {
  const d: DadosPessoa = {};
  const fones: string[] = [];
  let resto = texto.replace(/\r/g, "");

  // 1) Linhas com rótulo ("CPF: 123...").
  const livres: string[] = [];
  const enderecos: string[] = [];
  for (const linha of resto.split("\n")) {
    const m = linha.match(/^\s*([A-Za-zÀ-ú .\/\-]{2,30}?)\s*[:–]\s*(.+)$/);
    const alvo = m && ROTULOS.find(([re]) => re.test(m[1].trim()))?.[1];
    if (!m || !alvo) { livres.push(linha); continue; }
    const v = limpa(m[2]);
    if (alvo === "fone") fones.push(v);
    else if (alvo === "cpf" || alvo === "cnpj" || alvo === "documento") {
      d.documento = digitos(v);
      d.tipo = d.documento.length === 14 ? "PJ" : "PF";
    } else if (alvo === "endereco") enderecos.push(v);
    else if (alvo === "filiacao") [d.filiacao_1, d.filiacao_2] = separarFiliacao(v);
    else if (alvo === "filiacao_1" || alvo === "filiacao_2") d[alvo] = nomeProprio(v);
    else if (alvo === "nome") {
      // "LOCATÁRIA: FULANA, brasileira, ..." -> só o primeiro pedaço é o nome.
      const [nome, ...demais] = v.split(",");
      d.nome = nomeProprio(nome);
      if (demais.length) livres.push(demais.join(","));
    }
    else (d as Record<string, string>)[alvo] = v;
  }
  resto = [...livres, ...enderecos].join(", ").replace(/\n/g, " ")
    .replace(/\s+[-–|]\s+/g, ", ").replace(/\s+\/\s+/g, ", ");

  const tira = (re: RegExp) => {
    const m = resto.match(re);
    if (m) resto = resto.replace(m[0], " ");
    return m;
  };

  // 2) Padrões fortes.
  let m = tira(/[\w.+-]+@[\w-]+(\.[\w-]+)+/);
  if (m && !d.email) d.email = m[0].toLowerCase();

  m = tira(/\bfilh[oa] de\s+([^,;]+)/i);
  if (m && !d.filiacao_1 && !d.filiacao_2) [d.filiacao_1, d.filiacao_2] = separarFiliacao(m[1]);

  m = tira(/(?:CNPJ(?:\/MF)?[^\d]{0,25})?\b(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\b/i) ?? tira(/CNPJ(?:\/MF)?[^\d]{0,25}(\d{14})\b/i);
  if (m && !d.documento) { d.documento = digitos(m[1]); d.tipo = "PJ"; }

  m = tira(/(?:CPF(?:\/MF)?[^\d]{0,25})?\b(\d{3}\.\d{3}\.\d{3}-\d{2})\b/i) ?? tira(/CPF(?:\/MF)?[^\d]{0,25}(\d{11})\b/i);
  if (m && !d.documento) { d.documento = digitos(m[1]); d.tipo = "PF"; }
  if (!d.documento) {
    const solto = resto.match(/\b\d{11}\b/g)?.find(cpfValido);
    if (solto) { d.documento = solto; d.tipo = "PF"; resto = resto.replace(solto, " "); }
  }

  m = tira(/(?:portador[a]? d[ao]\s+)?(?:(?:c[ée]dula|carteira) de identidade\s*(?:RG)?|\bRG\b|R\.G\.|identidade)\s*(?:n[º°o.]*|sob o n[º°o.]*|:)?\s*([\dA-Z][\d.\-\/xX]{3,}(?:\s*[-\/]?\s*(?:SSP|SJS|SJ|PC|DETRAN|IGP|SESP|SDS)\s*[-\/]?\s*(?:[A-Z]{2})?)?)/i);
  if (m && !d.rg) d.rg = limpa(m[1]);

  m = tira(/CEP[\s:nº°.]*(\d{2}\.?\d{3}-?\d{3})/i) ?? tira(/\b(\d{5}-\d{3})\b/);
  if (m && !d.cep) d.cep = digitos(m[1]);

  // Telefones (depois de CPF/CEP para não confundir).
  const reFone = /(?:\+?55\s*)?\(?\b\d{2}\)?\s*9?\s?\d{4}[\s.\-]?\d{4}\b/g;
  for (const f of resto.match(reFone) ?? []) {
    const n = digitos(f).replace(/^55(?=\d{10,11}$)/, "");
    if (n.length >= 10 && n.length <= 11) { fones.push(n); resto = resto.replace(f, " "); }
  }
  resto = resto.replace(/\b(?:telefones?|fones?|tel\.?|celular|cel\.?|whats(?:app)?|e-?mail|contato)\b[\s:]*(?=[,;]|$)/gi, " ");
  const fonesN = fones.map(digitos).filter((n) => n.length >= 10);
  const celular = fonesN.find((n) => n.length === 11 && n[2] === "9");
  if (celular && !d.whatsapp) d.whatsapp = celular;
  const outro = fonesN.find((n) => n !== d.whatsapp);
  if (outro && !d.telefone) d.telefone = outro;

  m = tira(/\b(solteir[oa]|casad[oa](?: sob o regime d[ea] [^,;]+)?|divorciad[oa]|separad[oa](?: judicialmente)?|vi[uú]v[oa]|em uni[ãa]o est[áa]vel|convivente em uni[ãa]o est[áa]vel)\b/i);
  if (m && !d.estado_civil) d.estado_civil = m[1].toLowerCase();

  m = tira(/\b(brasileir[oa]|argentin[oa]|uruguai[oa]|paraguai[oa]|portugues[a]?|italian[oa]|alem[ãa][o]?|espanhol[a]?|estrangeir[oa]|naturalizad[oa])\b/i);
  if (m && !d.nacionalidade) d.nacionalidade = m[1].toLowerCase();

  if (/pessoa jur[íi]dica|ltda\b|\bs\/?a\b|\beireli\b|\bme\b|\bepp\b/i.test(texto) && !d.tipo) d.tipo = "PJ";
  resto = resto.replace(/,?\s*pessoa jur[íi]dica de direito (?:privado|p[úu]blico)/i, " ");

  // 3) Endereço.
  m = tira(new RegExp(`(?:na |no |à |a )?\\b(${TIPOS_LOGRADOURO})\\s+([^,;]+?)(?:\\s*,\\s*|\\s+)(?:n[º°o.]*\\s*|número\\s*)?(\\d+[A-Za-z]?|s\\/n[º°]?)\\b`, "i"));
  if (m && !d.logradouro) {
    const tipo = m[1].replace(/^R\.$/i, "Rua").replace(/^Av\.?$/i, "Avenida");
    d.logradouro = limpa(`${tipo} ${m[2]}`);
    d.numero = m[3];
  } else if (!d.logradouro) {
    m = tira(new RegExp(`\\b(${TIPOS_LOGRADOURO})\\s+([^,;]+)`, "i"));
    if (m) d.logradouro = limpa(`${m[1]} ${m[2]}`);
  }
  m = tira(/\b((?:apto?\.?|apartamento|ap\.|sala|salas|conj(?:unto)?\.?|bloco|bl\.|casa|loja|fundos|andar|cobertura)\s*[\w\-\/º°]*(?:\s*(?:,|e)?\s*(?:bloco|bl\.|torre)\s*[\w\-]+)?)/i);
  if (m && !d.complemento) d.complemento = limpa(m[1]);
  m = tira(/\bbairro\s+([^,;]+)/i);
  if (m && !d.bairro) d.bairro = limpa(m[1]);

  m = tira(new RegExp(`(?:na cidade de|no munic[íi]pio de|em|cidade de|munic[íi]pio de)?\\s*([A-ZÀ-Ú][A-Za-zÀ-ú'\\s]{1,40}?)\\s*[\\/\\-–,]\\s*(${UFS})\\b`));
  if (m && !d.municipio_nome) { d.municipio_nome = limpa(m[1].replace(/^(na cidade de|no munic[íi]pio de|cidade de|munic[íi]pio de|em)\s+/i, "")); d.uf = m[2]; }
  resto = resto.replace(/\b(?:residente e domiciliad[oa]|domiciliad[oa]|residente|com sede|estabelecid[oa]|inscrit[oa]|portador[a]? d[ao]|sob o n[º°o.]*|n[º°o.]|nesta cidade|nesta|neste ato|representad[oa])\b/gi, " ");

  // 4) Nome e profissão nos pedaços que sobraram.
  const pedacos = resto.split(/[,;\n]/).map(limpa).filter((p) => p && !/^(e|na|no|em|de|com|à|a|o|nº)$/i.test(p));
  if (!d.nome && pedacos.length) {
    const i = pedacos.findIndex((p) => /^[A-Za-zÀ-ú'.\s]{5,}$/.test(p) && p.split(" ").length >= 2);
    if (i >= 0) {
      d.nome = nomeProprio(pedacos[i].replace(/^(?:locat[áa]ri[oa]|locador[a]?|fiador[a]?|de outro lado|e de outro|contratante)\s*[:\-]?\s*/i, ""));
      pedacos.splice(i, 1);
    }
  }
  if (d.tipo !== "PJ" && !d.profissao) {
    const i = pedacos.findIndex((p) => /^[a-zà-ú][a-zà-ú\s\-()]{2,40}$/.test(p) && p.split(" ").length <= 4);
    if (i >= 0) { d.profissao = pedacos[i]; pedacos.splice(i, 1); }
  }
  if (d.logradouro && !d.bairro) {
    const i = pedacos.findIndex((p) => /^[A-ZÀ-Ú][A-Za-zÀ-ú'\s]{2,40}$/.test(p) && p !== d.municipio_nome);
    if (i >= 0) { d.bairro = pedacos[i]; pedacos.splice(i, 1); }
  }

  if (d.nome && !d.nome_curto && d.tipo !== "PJ") d.nome_curto = d.nome.split(" ")[0];
  if (d.documento && !d.tipo) d.tipo = d.documento.length === 14 ? "PJ" : "PF";
  if (d.uf) d.uf = d.uf.toUpperCase();
  for (const k of Object.keys(d) as (keyof DadosPessoa)[]) if (!d[k]) delete d[k];
  return { dados: d, sobra: pedacos.filter((p) => p.length > 1) };
}
