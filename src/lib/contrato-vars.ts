import { moeda } from "./format.ts";
import { moedaExtenso, inteiroExtenso, dataExtenso, nomeMes } from "./extenso.ts";

export type PessoaDoc = {
  tipo?: string | null; nome: string; documento?: string | null; rg?: string | null; nacionalidade?: string | null;
  profissao?: string | null; estado_civil?: string | null; email?: string | null; whatsapp?: string | null;
  logradouro?: string | null; numero?: string | null; complemento?: string | null; bairro?: string | null;
  cep?: string | null; municipio_nome?: string | null; uf?: string | null;
  /** Para PJ: quem assina pela empresa. */
  representante?: { pessoa: PessoaDoc; cargo?: string | null } | null;
};

export type DadosContratoDoc = {
  locador: PessoaDoc;
  locatario: PessoaDoc;
  /** Demais locatários, além do principal. */
  outrosLocatarios?: PessoaDoc[];
  locatarioFeminino?: boolean;
  fiador?: PessoaDoc | null;
  fiadorFeminino?: boolean;
  fiadorGarantia?: string | null;
  caucao?: number | null;
  sala: string;
  area?: number | string | null;
  andar?: number | string | null;
  salaDescricao?: string | null;
  imovelEndereco: string;
  inicio: string;
  prazoMeses: number;
  fim?: string | null;
  aluguel: number;
  condicaoEspecial?: string | null;
  diaVencimento: number;
  dadosBancarios?: string | null;
  contatoWhatsapp?: string | null;
  contatoEmail?: string | null;
  emailNotificacao?: string | null;
  multaAtraso: number;
  jurosMes: number;
  jurosCompostos: boolean;
  indices: string[];
  criterio: "maior" | "media" | "unico";
  mesReajuste: number;
  ramo?: string | null;
  multaRescisoria: number;
  avisoPrevio: number;
  foro: string;
  cidade: string;
  dataDocumento: string;
};

export const NOME_INDICE: Record<string, string> = {
  IGPM: "IGP-M/FGV", IPCA: "IPCA/IBGE", INPC: "INPC/IBGE", IVAR: "IVAr/FGV", IPCFIPE: "IPC-Fipe", IPCBR: "IPC-Br/FGV",
};

const fmtDoc = (d?: string | null) => {
  if (!d) return "";
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return d;
};
const fmtCep = (c?: string | null) => (c && c.length === 8 ? `${c.slice(0, 5)}-${c.slice(5)}` : c ?? "");
export const fmtFone = (w?: string | null) => {
  const n = (w ?? "").replace(/\D/g, "").replace(/^55/, "");
  return n.length >= 10 ? `${n.slice(0, 2)}-${n.slice(2, n.length - 4)}-${n.slice(-4)}` : w ?? "";
};

const listaE = (xs: string[], sep = ", ") => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(sep)} e ${xs[xs.length - 1]}`);
const listaOu = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ou ${xs[xs.length - 1]}`);

export function qualificacao(p: PessoaDoc): string {
  const nome = p.nome.toUpperCase();
  const endereco = [p.logradouro && `${p.logradouro}${p.numero ? `, ${p.numero}` : ""}`, p.complemento, p.bairro, p.cep && `CEP ${fmtCep(p.cep)}`, p.municipio_nome && `${p.municipio_nome}${p.uf ? ` - ${p.uf}` : ""}`].filter(Boolean).join(", ");
  if (p.tipo === "PJ") {
    const rep = p.representante;
    const porQuem = rep?.pessoa?.nome
      ? `neste ato representada por ${rep.cargo ? `seu(sua) ${rep.cargo}, ` : ""}${qualificacao({ ...rep.pessoa, representante: null })}`
      : "";
    return [nome, `inscrita no CNPJ sob o nº ${fmtDoc(p.documento)}`, endereco && `com sede na ${endereco}`, p.email && `e-mail ${p.email}`, porQuem].filter(Boolean).join(", ");
  }
  return [nome, p.nacionalidade ?? "brasileiro(a)", p.estado_civil, p.profissao, p.documento && `CPF ${fmtDoc(p.documento)}`, p.rg && `RG ${p.rg}`,
    endereco && `residente e domiciliado(a) na ${endereco}`, p.email && `e-mail ${p.email}`].filter(Boolean).join(", ");
}

function fimPadrao(inicio: string, meses: number) {
  const d = new Date(inicio + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + meses);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function primeiroVencimento(inicio: string, dia: number) {
  const d = new Date(inicio + "T00:00:00Z");
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1; // mês seguinte ao primeiro mês de uso
  const alvo = new Date(Date.UTC(y, m, dia));
  return `${String(alvo.getUTCDate()).padStart(2, "0")}/${String(alvo.getUTCMonth() + 1).padStart(2, "0")}/${alvo.getUTCFullYear()}`;
}

/** Variáveis do modelo de contrato a partir dos dados do sistema. */
export function variaveisContrato(d: DadosContratoDoc): Record<string, string> {
  const fem = d.locatarioFeminino;
  const locs = [d.locatario, ...(d.outrosLocatarios ?? [])].filter((p) => p.nome);
  const pl = locs.length > 1;
  const rot = (sing: [string, string], plur: [string, string]) => (pl ? plur : sing)[fem ? 1 : 0];
  const fimISO = d.fim ?? fimPadrao(d.inicio, d.prazoMeses);
  const fiadorFem = d.fiadorFeminino;
  const criterio = d.criterio === "media" ? "média dos índices" : d.criterio === "unico" ? "índice indicado" : "maior índice";
  return {
    locador_qualificacao: qualificacao(d.locador),
    locador_nome: d.locador.nome.toUpperCase(),
    locatario_qualificacao: pl ? listaE(locs.map(qualificacao), "; ") : qualificacao(d.locatario),
    locatario_nome: listaE(locs.map((p) => p.nome.toUpperCase())) || d.locatario.nome.toUpperCase(),
    locatario_rotulo: rot(["LOCATÁRIO", "LOCATÁRIA"], ["LOCATÁRIOS", "LOCATÁRIAS"]),
    o_locatario: rot(["o LOCATÁRIO", "a LOCATÁRIA"], ["os LOCATÁRIOS", "as LOCATÁRIAS"]),
    O_locatario: rot(["O LOCATÁRIO", "A LOCATÁRIA"], ["Os LOCATÁRIOS", "As LOCATÁRIAS"]),
    do_locatario: rot(["do LOCATÁRIO", "da LOCATÁRIA"], ["dos LOCATÁRIOS", "das LOCATÁRIAS"]),
    ao_locatario: rot(["ao LOCATÁRIO", "à LOCATÁRIA"], ["aos LOCATÁRIOS", "às LOCATÁRIAS"]),
    sala: d.sala,
    area: d.area ? String(d.area).replace(".", ",") : "",
    andar: d.andar ? String(d.andar) : "",
    sala_descricao: d.salaDescricao ? `${d.salaDescricao}, ` : "",
    imovel_endereco: d.imovelEndereco,
    prazo_meses: String(d.prazoMeses),
    prazo_extenso: inteiroExtenso(d.prazoMeses),
    inicio_extenso: dataExtenso(d.inicio),
    fim_extenso: dataExtenso(fimISO),
    aluguel: moeda(d.aluguel),
    aluguel_extenso: moedaExtenso(d.aluguel),
    condicao_especial: d.condicaoEspecial ?? "",
    dia_vencimento: String(d.diaVencimento).padStart(2, "0"),
    dia_vencimento_extenso: inteiroExtenso(d.diaVencimento),
    primeiro_vencimento: primeiroVencimento(d.inicio, d.diaVencimento),
    dados_bancarios: d.dadosBancarios ?? "",
    contato_whatsapp: fmtFone(d.contatoWhatsapp),
    contato_email: d.contatoEmail ?? "",
    email_notificacao: d.emailNotificacao ?? d.contatoEmail ?? "",
    multa_atraso: String(d.multaAtraso).replace(".", ","),
    multa_atraso_extenso: inteiroExtenso(d.multaAtraso),
    juros_tipo: d.jurosCompostos ? "compostos" : "simples",
    juros_mes: String(d.jurosMes).replace(".", ","),
    indices_texto: listaOu(d.indices.map((i) => NOME_INDICE[i] ?? i)),
    criterio_texto: criterio,
    mes_reajuste: nomeMes(d.mesReajuste),
    ramo: d.ramo ?? "",
    multa_rescisoria: String(d.multaRescisoria).padStart(2, "0"),
    aviso_previo: String(d.avisoPrevio),
    fiador_qualificacao: d.fiador ? qualificacao(d.fiador) : "",
    fiador_nome: d.fiador ? d.fiador.nome.toUpperCase() : "",
    fiador_rotulo: fiadorFem ? "FIADORA" : "FIADOR",
    fiador_rotulo_min: fiadorFem ? "fiadora" : "fiador",
    fiador_artigo: fiadorFem ? "a" : "o",
    fiador_garantia: d.fiadorGarantia ?? "",
    garantia_caucao: d.caucao ? `${moeda(d.caucao)} (${moedaExtenso(d.caucao)})` : "",
    foro: d.foro,
    cidade_data: `${d.cidade}, ${dataExtenso(d.dataDocumento).replace(/^0/, "")}`,
  };
}
