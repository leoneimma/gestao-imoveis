"use client";

import { useState } from "react";

type Area = "cadastro" | "imovel" | "contrato" | "financeiro" | "apoio" | "patrimonio" | "sistema";
type Tabela = { id: string; nome: string; area: Area; col: number; lin: number; desc: string };

const AREAS: Record<Area, { nome: string; fundo: string; borda: string; texto: string; linha: string; chip: string }> = {
  cadastro: { nome: "Pessoas", fundo: "#e0f2fe", borda: "#0284c7", texto: "#075985", linha: "#0284c7", chip: "bg-sky-100 text-sky-800" },
  imovel: { nome: "Imóveis e salas/apts", fundo: "#ede9fe", borda: "#7c3aed", texto: "#5b21b6", linha: "#7c3aed", chip: "bg-violet-100 text-violet-800" },
  contrato: { nome: "Contratos", fundo: "#d1fae5", borda: "#059669", texto: "#065f46", linha: "#059669", chip: "bg-emerald-100 text-emerald-800" },
  financeiro: { nome: "Financeiro", fundo: "#fef3c7", borda: "#d97706", texto: "#92400e", linha: "#d97706", chip: "bg-amber-100 text-amber-800" },
  patrimonio: { nome: "Patrimônio", fundo: "#ffe4e6", borda: "#e11d48", texto: "#9f1239", linha: "#e11d48", chip: "bg-rose-100 text-rose-800" },
  sistema: { nome: "Sistema", fundo: "#f1f5f9", borda: "#64748b", texto: "#334155", linha: "#64748b", chip: "bg-slate-100 text-slate-700" },
  apoio: { nome: "Apoio", fundo: "#f1f5f9", borda: "#64748b", texto: "#334155", linha: "#64748b", chip: "bg-slate-100 text-slate-700" },
};

const T: Tabela[] = [
  // Coluna 0 – pessoas
  { id: "pessoa", nome: "pessoa", area: "cadastro", col: 0, lin: 1, desc: "Qualquer pessoa ou empresa: locatários, proprietários, fiadores, imobiliária. Guarda CPF/CNPJ, filiação, contatos, endereço e data de óbito." },
  { id: "proprietario", nome: "proprietario", area: "cadastro", col: 0, lin: 3, desc: "Marca quais pessoas são donas de imóveis e a conta padrão de recebimento." },
  { id: "conta_bancaria", nome: "conta_bancaria", area: "cadastro", col: 0, lin: 5, desc: "Contas bancárias e chaves PIX de cada titular." },
  { id: "municipio", nome: "municipio", area: "cadastro", col: 0, lin: 7, desc: "Municípios do IBGE, usados nos endereços." },
  { id: "pessoa_representante", nome: "pessoa_representante", area: "cadastro", col: 0, lin: 9, desc: "Liga empresas (PJ) às pessoas físicas que as representam, com o cargo e quem assina por padrão. Usada na qualificação dos contratos." },
  // Coluna 1 – imóvel
  { id: "imovel", nome: "imovel", area: "imovel", col: 1, lin: 0, desc: "Todos os imóveis, alugados ou não: codinome único (campo nome), apelido, endereço, áreas, situação, CIB e códigos do Imposto de Renda. Está alugado o imóvel que tem contrato em vigor. O campo nos_alugueis diz se toda a equipe vê o imóvel ou só quem vê o patrimônio." },
  { id: "imovel_proprietario", nome: "imovel_proprietario", area: "imovel", col: 1, lin: 1.5, desc: "Percentual de cada proprietário nos aluguéis e rateios. A propriedade registrada em cartório fica em pat_titularidade." },
  { id: "matricula_iptu", nome: "matricula_iptu", area: "imovel", col: 1, lin: 3, desc: "As inscrições de IPTU de cada imóvel, com área." },
  { id: "iptu_anual", nome: "iptu_anual", area: "imovel", col: 1, lin: 4.5, desc: "Valor do IPTU de cada inscrição, por ano. Base do rateio por área." },
  { id: "unidade", nome: "unidade (sala/apt)", area: "imovel", col: 1, lin: 6, desc: "Cada sala/apt, sempre dentro de um imóvel (de onde vem o endereço): andar, áreas, situação (alugada, vaga, uso da proprietária, temporada), condomínio e IPTU padrão." },
  // Coluna 2 – contratos
  { id: "rateio_iptu", nome: "rateio_iptu", area: "imovel", col: 1, lin: 7.5, desc: "Parte de cada sala/apt no IPTU do ano, pela área, e quem arca: o contrato, o proprietário que usa ou os proprietários pelo percentual." },
  { id: "acerto_proprietario", nome: "acerto_proprietario", area: "imovel", col: 1, lin: 9, desc: "Quitações do saldo anual do IPTU entre os proprietários." },
  { id: "leitura_consumo", nome: "leitura_consumo", area: "imovel", col: 1, lin: 10.5, desc: "Leituras de consumo por sala/apt ou medidor." },
  { id: "contrato", nome: "contrato", area: "contrato", col: 2, lin: 3, desc: "A locação, sempre de um imóvel: locador, beneficiário, início, prazo, vencimento, índices e critério de reajuste, imobiliária e taxa." },
  { id: "contrato_unidade", nome: "contrato_unidade", area: "contrato", col: 2, lin: 0, desc: "Quais salas/apts cada contrato abrange (um contrato pode ter várias salas/apts, todas do mesmo imóvel)." },
  { id: "contrato_parte", nome: "contrato_parte", area: "contrato", col: 2, lin: 1.5, desc: "Pessoas do contrato e o papel de cada uma: locatário, fiador, testemunha." },
  { id: "contrato_valor", nome: "contrato_valor", area: "contrato", col: 2, lin: 4.5, desc: "Valores do contrato com vigência (aluguel, condomínio, IPTU). Cada mudança cria uma nova faixa, preservando o histórico." },
  { id: "reajuste", nome: "reajuste", area: "contrato", col: 2, lin: 6, desc: "Cada reajuste calculado: índices, acumulado, percentual aplicado, valor antigo e novo, situação." },
  { id: "garantia", nome: "garantia", area: "contrato", col: 2, lin: 7.5, desc: "Caução, fiança ou seguro do contrato." },
  { id: "contrato_evento", nome: "contrato_evento", area: "contrato", col: 2, lin: 9, desc: "Histórico de fatos do contrato: assinatura, aditivo, aviso, desocupação." },
  // Coluna 3 – financeiro
  { id: "lancamento", nome: "lancamento", area: "financeiro", col: 3, lin: 1.5, desc: "Cada valor devido: sala/apt, contrato, mês (competência), conta, vencimento, valor e situação." },
  { id: "pagamento_alocacao", nome: "pagamento_alocacao", area: "financeiro", col: 3, lin: 0, desc: "Liga pagamentos a lançamentos: quanto de cada pagamento quitou cada lançamento." },
  { id: "pagamento", nome: "pagamento", area: "financeiro", col: 3, lin: 3, desc: "Cada dinheiro recebido: quem pagou, data, valor bruto, taxa retida pela imobiliária, meio e conta." },
  { id: "encargo_atraso", nome: "encargo_atraso", area: "financeiro", col: 3, lin: 4.5, desc: "Multa, juros e correção calculados para um lançamento pago com atraso." },
  { id: "despesa", nome: "despesa", area: "financeiro", col: 3, lin: 6, desc: "Gastos do prédio ou de um contrato: classe, valor, fornecedor, quem pagou. Inclui a taxa da imobiliária." },
  { id: "despesa_rateio", nome: "despesa_rateio", area: "financeiro", col: 3, lin: 7.5, desc: "Divisão de uma despesa entre as salas/apts, por área." },
  { id: "reserva_temporada", nome: "reserva_temporada", area: "financeiro", col: 3, lin: 9, desc: "Reservas por diária: hóspede, datas, valor bruto e taxas." },
  // Coluna 4 – apoio
  { id: "indice", nome: "indice", area: "apoio", col: 4, lin: 0, desc: "Os índices disponíveis (IGP-M, IPCA, INPC, IPC-Fipe, IVAR) e a série do Banco Central." },
  { id: "indice_valor", nome: "indice_valor", area: "apoio", col: 4, lin: 1.5, desc: "Variação mensal de cada índice." },
  { id: "tipo_conta", nome: "tipo_conta", area: "apoio", col: 4, lin: 3, desc: "Tipos de cobrança: aluguel, condomínio, IPTU, caução, benfeitoria, multa…" },
  { id: "classe_despesa", nome: "classe_despesa", area: "apoio", col: 4, lin: 4.5, desc: "Classes de despesa: elevador, limpeza, água, energia, IPTU, taxa de administração…" },
  { id: "modelo_documento", nome: "modelo_documento", area: "apoio", col: 4, lin: 6, desc: "Modelos de contrato e notificação, com campos {{…}}." },
  { id: "documento_gerado", nome: "documento_gerado", area: "apoio", col: 4, lin: 7.5, desc: "Registro de cada documento Word gerado e para qual contrato." },
  { id: "cobranca_envio", nome: "cobranca_envio", area: "apoio", col: 4, lin: 9, desc: "Histórico das cobranças enviadas por WhatsApp ou e-mail." },
  { id: "modelo_mensagem", nome: "modelo_mensagem", area: "apoio", col: 4, lin: 10.5, desc: "Modelos de mensagem de cobrança por WhatsApp e e-mail." },
  // Coluna 5 – patrimônio (só para quem tem a permissão)
  { id: "pat_titularidade", nome: "pat_titularidade", area: "patrimonio", col: 5, lin: 0, desc: "Quem é dono de cada imóvel conforme o registro, em fração exata, com início, fim e o ato de origem." },
  { id: "pat_titular", nome: "pat_titular", area: "patrimonio", col: 5, lin: 1.5, desc: "Titulares do patrimônio. Cada um é ligado a uma pessoa, cadastrada se faltar." },
  { id: "pat_registro", nome: "pat_registro", area: "patrimonio", col: 5, lin: 3, desc: "Matrículas e transcrições no Registro de Imóveis, inclusive de terceiros, para referência." },
  { id: "pat_ato", nome: "pat_ato", area: "patrimonio", col: 5, lin: 4.5, desc: "Atos de cada registro (R-1, AV-2…): data, natureza, valor na moeda da época, ônus, cancelamento e conferência." },
  { id: "pat_ato_parte", nome: "pat_ato_parte", area: "patrimonio", col: 5, lin: 6, desc: "Pessoas de cada ato: transmitente, adquirente, credor, usufrutuário." },
  { id: "pat_certidao", nome: "pat_certidao", area: "patrimonio", col: 5, lin: 7.5, desc: "Certidões recebidas: data, folhas e código de autenticidade." },
  { id: "pat_arquivo", nome: "pat_arquivo", area: "patrimonio", col: 5, lin: 9, desc: "PDFs dos registros, guardados em área privada." },
  { id: "pat_pagina", nome: "pat_pagina", area: "patrimonio", col: 5, lin: 10.5, desc: "Texto de cada página dos PDFs, usado na pesquisa." },
  // Coluna 6 – sistema
  { id: "usuario_autorizado", nome: "usuario_autorizado", area: "sistema", col: 6, lin: 0, desc: "E-mails que podem entrar, o papel de cada um e se vê o patrimônio." },
  { id: "perfil", nome: "perfil", area: "sistema", col: 6, lin: 1.5, desc: "Usuários que já entraram no sistema." },
  { id: "auditoria", nome: "auditoria", area: "sistema", col: 6, lin: 3, desc: "Histórico do que foi incluído, alterado ou excluído, com quem fez e quando." },
  { id: "anexo", nome: "anexo", area: "sistema", col: 6, lin: 4.5, desc: "Arquivos ligados a um cadastro, como os documentos de uma pessoa ou de um contrato." },
  { id: "configuracao", nome: "configuracao", area: "sistema", col: 6, lin: 6, desc: "Ajustes gerais do sistema." },
];

// filho → pai (chave estrangeira)
const L: [string, string][] = [
  ["proprietario", "pessoa"], ["conta_bancaria", "pessoa"], ["pessoa_representante", "pessoa"], ["pessoa", "municipio"], ["perfil", "pessoa"],
  ["imovel_proprietario", "imovel"], ["imovel_proprietario", "proprietario"], ["matricula_iptu", "imovel"], ["iptu_anual", "matricula_iptu"],
  ["unidade", "imovel"], ["leitura_consumo", "unidade"], ["unidade", "matricula_iptu"], ["unidade", "proprietario"],
  ["contrato", "imovel"], ["contrato", "proprietario"], ["contrato", "indice"],
  ["contrato_unidade", "contrato"], ["contrato_unidade", "unidade"], ["contrato_parte", "contrato"], ["contrato_parte", "pessoa"],
  ["contrato_valor", "contrato"], ["contrato_valor", "tipo_conta"], ["reajuste", "contrato"], ["garantia", "contrato"], ["contrato_evento", "contrato"],
  ["indice_valor", "indice"],
  ["lancamento", "contrato"], ["lancamento", "unidade"], ["lancamento", "tipo_conta"], ["lancamento", "pessoa"],
  ["pagamento", "pessoa"], ["pagamento", "conta_bancaria"], ["pagamento_alocacao", "pagamento"], ["pagamento_alocacao", "lancamento"], ["encargo_atraso", "lancamento"],
  ["despesa", "imovel"], ["despesa", "contrato"], ["despesa", "classe_despesa"], ["despesa", "pagamento"], ["despesa_rateio", "despesa"], ["despesa_rateio", "unidade"], ["rateio_iptu", "unidade"], ["rateio_iptu", "contrato"], ["acerto_proprietario", "proprietario"],
  ["reserva_temporada", "unidade"], ["documento_gerado", "modelo_documento"], ["documento_gerado", "contrato"], ["cobranca_envio", "contrato"],
  ["pat_titularidade", "imovel"], ["pat_titularidade", "pat_titular"], ["pat_titularidade", "pat_ato"], ["pat_titular", "pessoa"],
  ["pat_registro", "imovel"], ["pat_ato", "pat_registro"], ["pat_ato_parte", "pat_ato"], ["pat_ato_parte", "pat_titular"],
  ["pat_certidao", "pat_registro"], ["pat_certidao", "pat_arquivo"], ["pat_arquivo", "pat_registro"], ["pat_pagina", "pat_arquivo"],
];

const W = 168, H = 34, CX = 230, CY = 52, PX = 16, PY = 40;
const pos = (t: Tabela) => ({ x: PX + t.col * CX, y: PY + t.lin * CY });

export function MapaTabelas() {
  const [sel, setSel] = useState<string | null>("lancamento");
  const porId = Object.fromEntries(T.map((t) => [t.id, t]));
  const ligadas = new Set<string>();
  if (sel) for (const [a, b] of L) { if (a === sel) ligadas.add(b); if (b === sel) ligadas.add(a); }
  const atual = sel ? porId[sel] : null;
  const largura = PX * 2 + 6 * CX + W;
  const altura = PY + 10.5 * CY + H + 16;

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        {Object.entries(AREAS).map(([k, a]) => <span key={k} className={`badge ${a.chip}`}>{a.nome}</span>)}
        <span className="text-slate-500">Clique numa tabela para ver para que serve e com quem ela se liga.</span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <svg viewBox={`0 0 ${largura} ${altura}`} width={largura} height={altura} className="max-w-none" role="img" aria-label="Mapa das tabelas do sistema">
          {[0, 1, 2, 3, 4, 5, 6].map((c) => {
            const area = (["cadastro", "imovel", "contrato", "financeiro", "apoio", "patrimonio", "sistema"] as Area[])[c];
            return <text key={c} x={PX + c * CX + W / 2} y={22} textAnchor="middle" fontSize={12} fontWeight={700} fill={AREAS[area].texto}>{AREAS[area].nome.toUpperCase()}</text>;
          })}
          {L.map(([a, b], i) => {
            const ta = porId[a], tb = porId[b];
            if (!ta || !tb) return null;
            const pa = pos(ta), pb = pos(tb);
            let d: string;
            if (ta.col === tb.col) {
              const x = pa.x + W, y1 = pa.y + H / 2, y2 = pb.y + H / 2;
              d = `M${x},${y1} C${x + 40},${y1} ${x + 40},${y2} ${x},${y2}`;
            } else {
              const esq = ta.col < tb.col;
              const x1 = esq ? pa.x + W : pa.x, x2 = esq ? pb.x : pb.x + W;
              const y1 = pa.y + H / 2, y2 = pb.y + H / 2, m = (x1 + x2) / 2;
              d = `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}`;
            }
            const ativa = sel && (a === sel || b === sel);
            return (
              <path key={i} d={d} fill="none" stroke={ativa ? AREAS[porId[sel!].area].linha : "#cbd5e1"} strokeWidth={ativa ? 2.2 : 1}
                opacity={sel && !ativa ? 0.35 : 1} markerEnd={ativa ? "url(#seta)" : undefined} />
            );
          })}
          <defs>
            <marker id="seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="#475569" />
            </marker>
          </defs>
          {T.map((t) => {
            const p = pos(t), a = AREAS[t.area];
            const destaque = t.id === sel, vizinha = ligadas.has(t.id);
            const apagada = sel && !destaque && !vizinha;
            return (
              <g key={t.id} onClick={() => setSel(t.id === sel ? null : t.id)} style={{ cursor: "pointer" }} opacity={apagada ? 0.45 : 1}>
                <rect x={p.x} y={p.y} width={W} height={H} rx={8} fill={destaque ? a.borda : a.fundo} stroke={a.borda} strokeWidth={destaque || vizinha ? 2 : 1} />
                <text x={p.x + W / 2} y={p.y + H / 2 + 4} textAnchor="middle" fontSize={12.5} fontFamily="ui-monospace, monospace" fill={destaque ? "#fff" : a.texto} fontWeight={600}>{t.nome}</text>
              </g>
            );
          })}
        </svg>
      </div>
      {atual && (
        <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div className="mb-1 flex items-center gap-2">
            <code className="text-base font-semibold">{atual.nome}</code>
            <span className={`badge ${AREAS[atual.area].chip}`}>{AREAS[atual.area].nome}</span>
          </div>
          <p className="text-slate-700">{atual.desc}</p>
          <p className="mt-2 text-slate-600">
            <b>Liga-se a:</b>{" "}
            {ligadas.size === 0 && "nenhuma tabela"}
            {[...ligadas].map((id, i) => (
              <span key={id}>{i > 0 && ", "}<button className="link" onClick={() => setSel(id)}>{porId[id].nome}</button></span>
            ))}
          </p>
        </div>
      )}
    </div>
  );
}

export const TABELAS_MAPA = T;
export const AREAS_MAPA = AREAS;
