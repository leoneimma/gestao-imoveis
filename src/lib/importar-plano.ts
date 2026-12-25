// Converte a planilha antiga dos aluguéis num plano de carga para o banco.
// Parte pura (sem acesso ao banco), para poder ser testada.
// Os dados das pessoas, das salas e dos contratos vêm de um arquivo .json à parte,
// que fica fora do repositório (ver importar-config.ts).
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { codinomeImovel } from "./codinome.ts";
import type { ConfigImportacao, Locacao } from "./importar-config.ts";

type Cel = string | number | Date | null;
const uuid = () => crypto.randomUUID();
const r2 = (n: number) => Math.round(n * 100) / 100;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const mes1 = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
const digitos = (s: unknown) => (s ? String(s).replace(/\D/g, "") || null : null);

function valor(c: ExcelJS.CellValue): Cel {
  if (c === null || c === undefined) return null;
  if (c instanceof Date) return c;
  if (typeof c === "object") {
    if ("result" in c) return valor(c.result as ExcelJS.CellValue);
    if ("richText" in c) return c.richText.map((t) => t.text).join("");
    if ("text" in c) return String(c.text);
    if ("hyperlink" in c) return String((c as { hyperlink: string }).hyperlink);
    return null;
  }
  return c as Cel;
}

function linhas(ws: ExcelJS.Worksheet, desde = 2): Cel[][] {
  const out: Cel[][] = [];
  ws.eachRow({ includeEmpty: false }, (row, n) => {
    if (n < desde) return;
    const vals: Cel[] = [];
    for (let i = 1; i <= Math.max(row.cellCount, 16); i++) vals.push(valor(row.getCell(i).value));
    out.push(vals);
  });
  return out;
}

const CONTA: Record<string, string> = { "Aluguel": "ALUGUEL", "Condomínio": "CONDOMINIO", "IPTU": "IPTU", "Caução": "CAUCAO", "Benfeitoria": "BENFEITORIA" };
const CLASSE: [RegExp, string][] = [[/elevador/i, "ELEVADOR"], [/ppci/i, "PPCI"], [/manuten/i, "MANUTENCAO"], [/limpeza/i, "LIMPEZA"], [/energia/i, "ENERGIA"], [/água|agua/i, "AGUA"], [/iptu/i, "IPTU"]];

function meio(txt: string | null, apelidoImobiliaria?: string): string {
  const t = (txt ?? "").toLowerCase();
  if (t.includes("pix")) return "pix";
  if (t.includes("ted") || t.includes("transf")) return "ted";
  if (t.includes("boleto")) return "boleto";
  if (t.includes("dinheiro")) return "dinheiro";
  if (t.includes("imobili") || (apelidoImobiliaria && t.includes(apelidoImobiliaria.toLowerCase()))) return "imobiliaria";
  if (t.includes("dep")) return "deposito";
  if (t.includes("débito") || t.includes("debito")) return "outro";
  return t ? "outro" : "pix";
}

const codigoSala = (s: string) => s.replace(/^Sala\s*/i, "").replace(/[\s-]/g, "").toUpperCase();

/** Remove comentários do arquivo: o exceljs falha ao ler comentários "encadeados" do Excel 365. */
async function semComentarios(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const zip = await JSZip.loadAsync(buf);
  for (const nome of Object.keys(zip.files)) {
    if (/^xl\/(comments|threadedComments|persons|drawings\/vmlDrawing)/i.test(nome)) zip.remove(nome);
    else if (/^xl\/worksheets\/_rels\/.*\.rels$/.test(nome)) {
      const xml = await zip.file(nome)!.async("string");
      zip.file(nome, xml.replace(/<Relationship [^>]*(comments|threadedComment|vmlDrawing|person)[^>]*\/>/gi, ""));
    } else if (/^xl\/worksheets\/sheet\d+\.xml$/.test(nome)) {
      const xml = await zip.file(nome)!.async("string");
      zip.file(nome, xml.replace(/<legacyDrawing [^>]*\/>/g, ""));
    }
  }
  return zip.generateAsync({ type: "arraybuffer" });
}

// ----------------------------------------------------------------------
export type Plano = Awaited<ReturnType<typeof montarPlano>>;

export async function montarPlano(buf: ArrayBuffer, cfg: ConfigImportacao, ateCompetencia: string) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await semComentarios(buf));
  const aba = (n: string) => {
    const ws = wb.getWorksheet(n);
    if (!ws) throw new Error(`Aba "${n}" não encontrada na planilha.`);
    return ws;
  };
  const avisos: string[] = [];

  // Livro de locações: o formato novo tem a coluna EDIFICAÇÃO antes de SALA.
  const livro = aba("Livro Locacoes");
  const cab = linhas(livro, 1)[0] ?? [];
  const off = String(cab[0] ?? "").toUpperCase().startsWith("EDIFICA") ? 1 : 0;
  const edificacoes = new Set<string>();
  if (off) for (const l of linhas(livro)) if (l[0] && l[1]) edificacoes.add(String(l[0]).trim());
  const nomeEdificacao = [...edificacoes][0] ?? cfg.imovel.nome;
  if (edificacoes.size > 1)
    avisos.push(`A planilha tem ${edificacoes.size} edificações (${[...edificacoes].join(", ")}). Só ${nomeEdificacao} foi importada; cadastre as outras em Edificações e salas.`);

  // Pessoas: proprietários e imobiliária
  const pessoa: Record<string, unknown>[] = [];
  const proprietario: Record<string, unknown>[] = [];
  const prop: Record<string, string> = {};
  for (const { chave: k, nome } of cfg.proprietarios) {
    const pid = uuid(), id = uuid();
    pessoa.push({ id: pid, nome, nome_curto: nome.split(" ")[0] });
    proprietario.push({ id, pessoa_id: pid });
    prop[k] = id;
  }
  const imobiliariaId = cfg.imobiliaria ? uuid() : null;
  if (cfg.imobiliaria) pessoa.push({ id: imobiliariaId, tipo: "PJ", nome: cfg.imobiliaria.nome, observacao: cfg.imobiliaria.observacao ?? null });

  // Imóvel
  const imovelId = uuid();
  const codinome = codinomeImovel(cfg.imovel.logradouro, cfg.imovel.numero);
  if (!codinome) throw new Error("Não consegui montar o codinome do imóvel. Confira a rua e o número no arquivo de configuração.");
  const imovel = [{ ...cfg.imovel, id: imovelId, nome: codinome, apelido: nomeEdificacao }];
  const imovel_proprietario = cfg.proprietarios.filter((p) => p.percentual)
    .map((p) => ({ imovel_id: imovelId, proprietario_id: prop[p.chave], percentual: p.percentual }));

  // Matrículas de IPTU
  const matricula_iptu: Record<string, unknown>[] = [];
  const iptu_anual: Record<string, unknown>[] = [];
  for (const l of linhas(aba("IPTU"))) {
    const insc = l[0] ? String(l[0]) : "";
    if (!/^\d{6}-\d{3}$/.test(insc)) continue;
    const id = uuid();
    matricula_iptu.push({ id, imovel_id: imovelId, inscricao: insc, area_m2: Number(String(l[1] ?? "").replace(/[^\d,]/g, "").replace(",", ".")) || null });
    if (typeof l[2] === "number") iptu_anual.push({ matricula_id: id, ano: 2025, valor_anual: r2(l[2]) });
  }

  // Salas
  const salasLinhas = linhas(aba("Salas"));
  const detalhe = new Map<string, Cel[]>();
  const resumo = new Map<string, Cel[]>();
  for (const l of salasLinhas) {
    if (l[8] !== null && /^\d{3}\s?[AB]?$/.test(String(l[8]))) detalhe.set(String(l[8]).replace(/\s/g, ""), l);
    if (typeof l[0] === "string" && /^Sala \d{3}(-[AB])?$/.test(l[0])) resumo.set(codigoSala(l[0]), l);
  }
  const unidade: Record<string, unknown>[] = [];
  const unidadeId: Record<string, string> = {};
  for (const { codigo: cod, situacao, usuario } of cfg.salas) {
    const d = detalhe.get(cod), s = resumo.get(cod);
    const num = (v: Cel) => (typeof v === "number" ? v : null);
    const banh = d ? [11, 12, 13, 14].reduce((a, i) => a + (num(d[i]) ?? 0), 0) : 0;
    const priv = d ? num(d[9]) : null, sac = d ? num(d[10]) : null;
    const total0 = (s && num(s[1])) ?? (priv !== null ? r2(priv + (sac ?? 0) + banh) : null);
    const total = total0 === null ? null : r2(total0);
    const id = uuid();
    unidadeId[cod] = id;
    unidade.push({
      id, imovel_id: imovelId, codigo: cod, andar: Number(cod[0]), situacao,
      usuario_proprietario_id: usuario ? prop[usuario] : null,
      area_privativa_m2: priv, area_sacada_m2: sac, area_banheiro_m2: banh || null, area_total_m2: total,
      condominio_padrao: s && num(s[3]) !== null ? r2(num(s[3])!) : null,
      iptu_mensal_padrao: s && num(s[5]) !== null ? r2(num(s[5])!) : null,
      aluguel_referencia: s && num(s[2]) !== null ? r2(num(s[2])!) : null,
    });
  }

  const situacaoDe = new Map(cfg.salas.map((x) => [x.codigo, x]));

  // Locatários
  const pessoaPorNome = new Map<string, string[]>();
  for (const l of linhas(aba("Locatarios"))) {
    const nome = l[0] ? String(l[0]).trim() : "";
    if (!nome || cfg.ignorar_locatarios.some((x) => nome.startsWith(x))) continue;
    const doc = l[1] ? String(l[1]) : "";
    const apelido = doc.match(/\(([^)]+)\)/)?.[1];
    const contato = l[7] ? String(l[7]).trim() : null;
    const docNum = digitos(doc.replace(/\(.*\)/, ""));
    const k = nome.toUpperCase();
    const existente = docNum ? pessoa.find((p) => p.documento === docNum) : undefined;
    if (existente) {
      if (!(pessoaPorNome.get(k) ?? []).includes(existente.id as string)) pessoaPorNome.set(k, [...(pessoaPorNome.get(k) ?? []), existente.id as string]);
      continue;
    }
    const id = uuid();
    const whats = digitos(l[8]);
    pessoa.push({
      id, nome: contato ?? (apelido ? `${nome} (${apelido})` : nome),
      nome_curto: (contato ?? apelido ?? nome).split(" ")[0],
      tipo: (digitos(doc)?.length ?? 0) === 14 ? "PJ" : "PF",
      documento: docNum,
      whatsapp: whats ? `+${whats.startsWith("55") ? whats : `55${whats}`}` : null,
      email: l[9] ? String(l[9]).trim().toLowerCase() : null,
      observacao: [`Cadastro importado da planilha (${nome})`, l[10] ? String(l[10]) : null].filter(Boolean).join(" · "),
    });
    pessoaPorNome.set(k, [...(pessoaPorNome.get(k) ?? []), id]);
  }

  // Contratos
  const contrato: Record<string, unknown>[] = [];
  const contrato_unidade: Record<string, unknown>[] = [];
  const contrato_parte: Record<string, unknown>[] = [];
  const garantia: Record<string, unknown>[] = [];
  const contratoPorChave = new Map<string, { id: string; cfg: Locacao; locatario: string | null }>();
  for (const c of cfg.locacoes) {
    const id = uuid();
    contrato.push({
      id, codigo: c.codigo, imovel_id: imovelId, locador_id: prop[c.locador], beneficiario_id: prop[c.beneficiario ?? c.locador],
      administradora_id: c.imobiliaria ? imobiliariaId : null, taxa_administracao_pct: c.taxaAdm ?? null,
      status: c.status, inicio: c.inicio, prazo_meses: c.prazo, fim: c.fim ?? null, dia_vencimento: c.dia ?? 10,
      indices: c.indices, criterio_reajuste: c.criterio, mes_base_reajuste: c.mesBase ?? null,
      observacao: "Importado da planilha em " + new Date().toISOString().slice(0, 10),
    });
    for (const s of c.salas) contrato_unidade.push({ contrato_id: id, unidade_id: unidadeId[s] });
    let principal: string | null = null;
    for (const n of c.locatarios) {
      const ids = pessoaPorNome.get(n.toUpperCase()) ?? [];
      if (!ids.length) avisos.push(`Locatário "${n}" (${c.codigo}) não encontrado na aba Locatarios.`);
      ids.forEach((pid, i) => {
        if (contrato_parte.some((p) => p.contrato_id === id && p.pessoa_id === pid)) return;
        contrato_parte.push({ contrato_id: id, pessoa_id: pid, papel: "locatario", principal: i === 0 });
        principal ??= pid;
      });
    }
    if (c.caucao) garantia.push({ contrato_id: id, tipo: "caucao", valor: c.caucao, indice_correcao: "Poupança" });
    contratoPorChave.set(c.chave, { id, cfg: c, locatario: principal });
  }

  // Livro de locações -> lançamentos, pagamentos, valores com vigência
  const lancamento: Record<string, unknown>[] = [];
  const pagamento: Record<string, unknown>[] = [];
  const pagamento_alocacao: Record<string, unknown>[] = [];
  const despesa: Record<string, unknown>[] = [];
  const reserva_temporada: Record<string, unknown>[] = [];
  const serie = new Map<string, { comp: string; valor: number }[]>(); // contrato|conta -> valores por competência
  let ignoradas = 0;

  // Desconto e comissão da imobiliária vêm em linhas próprias: entram no aluguel do mesmo mês.
  const ajustes = new Map<string, { desconto: number; comissao: number }>();
  for (const l0 of linhas(livro)) {
    const l = off ? l0.slice(1) : l0;
    if (!l[0] || !(l[2] instanceof Date) || typeof l[4] !== "number") continue;
    const tipo = String(l[3] ?? "");
    if (tipo !== "Desconto" && !tipo.startsWith("Comiss")) continue;
    const k = `${String(l[0]).trim()}|${String(l[1] ?? "").trim()}|${mes1(l[2])}`;
    const a = ajustes.get(k) ?? { desconto: 0, comissao: 0 };
    if (tipo === "Desconto") a.desconto = r2(a.desconto + Math.abs(l[4])); else a.comissao = r2(a.comissao + Math.abs(l[4]));
    ajustes.set(k, a);
  }
  const usados = new Set<string>();

  for (const l0 of linhas(livro)) {
    if (off && l0[0] && String(l0[0]).trim() !== nomeEdificacao) { ignoradas++; continue; }
    const l = off ? l0.slice(1) : l0;
    const sala = l[0] ? String(l[0]).trim() : "";
    if (!sala || !(l[2] instanceof Date)) continue;
    const locat = l[1] ? String(l[1]).trim() : "";
    const comp = mes1(l[2]);
    const conta = CONTA[String(l[3] ?? "")];
    const devido = typeof l[4] === "number" ? r2(l[4]) : null;
    const venc = l[5] instanceof Date ? iso(l[5]) : null;
    const pago = typeof l[6] === "number" ? r2(l[6]) : null;
    const dataPg = l[7] instanceof Date ? iso(l[7]) : venc;
    const forma = l[8] ? String(l[8]) : null;
    const cod = codigoSala(sala);

    if (!locat && cfg.ignorar_salas_sem_locatario.includes(sala)) { ignoradas++; continue; }
    const tipoLinha = String(l[3] ?? "");
    if (tipoLinha === "Desconto" || tipoLinha.startsWith("Comiss")) continue; // somados ao aluguel do mês
    const daSala = situacaoDe.get(cod);
    if (daSala?.situacao === "temporada") {
      if (conta === "ALUGUEL" && pago) {
        const fimMes = new Date(Date.UTC(l[2].getUTCFullYear(), l[2].getUTCMonth() + 1, 1));
        reserva_temporada.push({ unidade_id: unidadeId[cod], plataforma: "Airbnb", hospede: "Total do mês (importado)", checkin: comp, checkout: iso(fimMes), valor_bruto: pago, data_recebimento: dataPg, observacao: forma });
      } else ignoradas++;
      continue;
    }
    if (daSala?.situacao === "uso_proprietario") {
      if ((conta === "CONDOMINIO" || conta === "IPTU") && devido && comp <= ateCompetencia)
        lancamento.push({ id: uuid(), unidade_id: unidadeId[cod], competencia: comp, conta, valor: devido, vencimento: venc ?? comp, beneficiario_id: daSala.usuario ? prop[daSala.usuario] : null, status: "rateio", origem: "importado", descricao: "Uso do proprietário" });
      else ignoradas++;
      continue;
    }
    const ct = contratoPorChave.get(`${sala}|${locat}`);
    if (!ct || !conta) { avisos.push(`Linha sem contrato mapeado: ${sala} / ${locat} / ${l[3]}`); ignoradas++; continue; }

    let valorLanc = devido;
    let pagoBruto = pago;
    let retido = 0;
    let descricao: string | undefined;
    const kAj = `${sala}|${locat}|${comp}`;
    const aj = conta === "ALUGUEL" ? ajustes.get(kAj) : undefined;
    if (aj && devido !== null) {
      usados.add(kAj);
      // Desconto reduz o aluguel devido e o pago; a comissão é retida pela imobiliária sobre o valor pago.
      if (aj.desconto) {
        valorLanc = r2(devido - aj.desconto);
        if (pago !== null) pagoBruto = r2(pago - aj.desconto);
        descricao = `Aluguel ${devido.toFixed(2).replace(".", ",")} com desconto de ${aj.desconto.toFixed(2).replace(".", ",")}`;
      }
      if (aj.comissao && pagoBruto) retido = aj.comissao;
    }
    if (valorLanc !== null && valorLanc > 0 && ["ALUGUEL", "CONDOMINIO", "IPTU"].includes(conta)) {
      const k = `${ct.id}|${conta}`;
      serie.set(k, [...(serie.get(k) ?? []), { comp, valor: devido ?? valorLanc }]); // valor de tabela, antes do desconto
    }
    if (comp > ateCompetencia || valorLanc === null) continue;

    const lid = uuid();
    lancamento.push({
      id: lid, contrato_id: ct.id, unidade_id: unidadeId[ct.cfg.salas[0]], competencia: comp, conta, valor: valorLanc,
      vencimento: venc ?? comp, beneficiario_id: prop[ct.cfg.beneficiario ?? ct.cfg.locador], responsavel_id: ct.locatario,
      status: "aberto", origem: "importado", ...(descricao ? { descricao } : {}),
    });
    if (pagoBruto) {
      const pid = uuid();
      const bruto = pagoBruto;
      pagamento.push({ id: pid, pagador_id: ct.locatario, data: dataPg, valor: bruto, valor_retido: retido, meio: ct.cfg.imobiliaria ? "imobiliaria" : meio(forma, cfg.imobiliaria?.apelido), observacao: forma });
      pagamento_alocacao.push({ pagamento_id: pid, lancamento_id: lid, valor: r2(Math.min(bruto, valorLanc)) });
      if (bruto > valorLanc) avisos.push(`${sala} ${comp.slice(0, 7)} ${l[3]}: pago ${bruto} maior que o devido ${valorLanc} (excedente não alocado).`);
      if (retido > 0)
        despesa.push({ imovel_id: imovelId, contrato_id: ct.id, unidade_id: unidadeId[ct.cfg.salas[0]], data: dataPg, competencia: comp, classe: "TAXA_ADM", historico: "Taxa de administração retida pela imobiliária", valor: retido, pagador_id: prop[ct.cfg.beneficiario ?? ct.cfg.locador], meio: "imobiliaria", pagamento_id: pid });
    }
  }

  for (const k of ajustes.keys()) if (!usados.has(k) && k.slice(k.lastIndexOf("|") + 1) <= ateCompetencia) avisos.push(`Desconto/comissão sem aluguel no mesmo mês: ${k}`);

  // Valores com vigência: agrupa competências consecutivas de mesmo valor.
  const contrato_valor: Record<string, unknown>[] = [];
  for (const [k, pontos] of serie) {
    const [contrato_id, conta] = k.split("|");
    const loc = [...contratoPorChave.values()].find((c) => c.id === contrato_id)!.cfg;
    const ord = [...new Map(pontos.map((p) => [p.comp, p])).values()].sort((a, b) => a.comp.localeCompare(b.comp));
    let ini = ord[0];
    for (let i = 1; i <= ord.length; i++) {
      const p = ord[i];
      if (!p || p.valor !== ini.valor) {
        const ultimo = ord[i - 1].comp;
        const [y, m] = ultimo.split("-").map(Number);
        const fim = iso(new Date(Date.UTC(y, m, 0)));
        const aberto = !p && loc.status !== "encerrado";
        contrato_valor.push({
          contrato_id, conta, valor: ini.valor,
          vigencia_inicio: ini === ord[0] && loc.inicio < ini.comp ? loc.inicio : ini.comp,
          vigencia_fim: aberto ? null : fim,
          motivo: ini === ord[0] ? "inicial" : conta === "ALUGUEL" ? "reajuste" : "acordo",
          observacao: "Histórico da planilha",
        });
        if (p) ini = p;
      }
    }
  }

  // Despesas do condomínio
  const pagadorDe = (texto: string) => {
    const p = cfg.proprietarios.find((x) => x.apelido && texto.includes(x.apelido.toLowerCase()));
    return p ? prop[p.chave] : null;
  };
  for (const l of linhas(aba("Livro Condomínio"))) {
    if (typeof l[4] !== "number" || !l[2]) continue;
    const semData = !(l[0] instanceof Date) || l[0].getUTCFullYear() < 2000;
    const classeTxt = String(l[1] ?? "");
    const pagadorTxt = String(l[5] ?? "").toLowerCase();
    despesa.push({
      imovel_id: imovelId, data: semData ? "2023-01-01" : iso(l[0] as Date),
      classe: CLASSE.find(([re]) => re.test(classeTxt))?.[1] ?? "OUTRO",
      historico: `${semData ? "[data não informada na planilha] " : ""}${l[2]}`,
      documento: l[3] ? String(l[3]) : null, valor: r2(l[4]),
      pagador_id: pagadorDe(pagadorTxt),
      meio: l[6] ? meio(String(l[6]), cfg.imobiliaria?.apelido) : null, comprovante: l[7] ? String(l[7]) : null,
    });
  }

  return {
    avisos, ignoradas,
    tabelas: {
      pessoa, proprietario, imovel, imovel_proprietario, matricula_iptu, iptu_anual, unidade,
      contrato, contrato_unidade, contrato_parte, garantia, contrato_valor,
      lancamento, pagamento, pagamento_alocacao, despesa, reserva_temporada,
    },
  };
}
