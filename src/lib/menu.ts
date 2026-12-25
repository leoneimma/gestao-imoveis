// Estrutura do menu, cores por área e a explicação curta de cada tela.
export type ItemMenu = { href: string; label: string; icone: string; descricao: string; ajuda: string; admin?: boolean; patrimonio?: boolean };
export type GrupoMenu = { titulo: string; cor: Cor; itens: ItemMenu[] };
export type Cor = "indigo" | "emerald" | "amber" | "sky" | "rose" | "slate";

export const GRUPOS: GrupoMenu[] = [
  {
    titulo: "Dia a dia",
    cor: "indigo",
    itens: [
      { href: "/", label: "Painel", icone: "painel", descricao: "Resumo do mês: quanto entrou, o que está em atraso e os próximos reajustes.", ajuda: "painel" },
      { href: "/lancamentos", label: "Lançamentos", icone: "lancamentos", descricao: "Tudo o que cada sala/apt deve por mês (aluguel, condomínio, IPTU, taxas) e os pagamentos recebidos.", ajuda: "lancamentos" },
      { href: "/cobrancas", label: "Cobranças", icone: "cobrancas", descricao: "Mensagens prontas de cobrança por WhatsApp ou e-mail para quem está em aberto.", ajuda: "cobrancas" },
    ],
  },
  {
    titulo: "Contratos",
    cor: "emerald",
    itens: [
      { href: "/contratos", label: "Contratos", icone: "contratos", descricao: "Locações ativas e encerradas, com partes, salas/apts, valores vigentes e índices de reajuste.", ajuda: "contratos" },
      { href: "/reajustes", label: "Reajustes", icone: "reajustes", descricao: "Cálculo dos reajustes anuais pelos índices oficiais (IGP-M, IPCA, IVAR…).", ajuda: "reajustes" },
      { href: "/documentos", label: "Documentos", icone: "documentos", descricao: "Gera contratos e notificações em Word a partir dos modelos.", ajuda: "documentos" },
    ],
  },
  {
    titulo: "Financeiro",
    cor: "amber",
    itens: [
      { href: "/despesas", label: "Despesas", icone: "despesas", descricao: "Gastos do prédio (elevador, limpeza, IPTU, obras) e a divisão entre as salas/apts.", ajuda: "despesas" },
      { href: "/iptu", label: "IPTU e rateio", icone: "iptu", descricao: "Valor do IPTU de cada ano, divisão entre as salas/apts pela área e acerto anual entre os proprietários.", ajuda: "iptu" },
      { href: "/temporada", label: "Temporada", icone: "temporada", descricao: "Reservas das salas/apts alugadas por temporada (estilo Airbnb).", ajuda: "temporada" },
      { href: "/relatorios", label: "Relatórios", icone: "relatorios", descricao: "Rendimentos por beneficiário (para o Imposto de Renda) e inadimplência.", ajuda: "relatorios" },
    ],
  },
  {
    titulo: "Patrimônio",
    cor: "rose",
    itens: [
      { href: "/patrimonio", label: "Patrimônio", icone: "patrimonio", descricao: "Todos os imóveis, alugados ou não, com matrículas, atos, titulares e certidões.", ajuda: "patrimonio", patrimonio: true },
    ],
  },
  {
    titulo: "Cadastros",
    cor: "sky",
    itens: [
      { href: "/imoveis", label: "Imóveis e salas/apts", icone: "imoveis", descricao: "Todos os imóveis, alugados ou não, com endereço, suas salas/apts, áreas, inscrições de IPTU e proprietários.", ajuda: "imoveis" },
      { href: "/pessoas", label: "Pessoas", icone: "pessoas", descricao: "Locatários, proprietários, fiadores e imobiliárias, com contatos.", ajuda: "pessoas" },
      { href: "/indices", label: "Índices", icone: "indices", descricao: "Valores mensais dos índices econômicos, atualizados do Banco Central.", ajuda: "indices" },
    ],
  },
  {
    titulo: "Sistema",
    cor: "slate",
    itens: [
      { href: "/ajuda", label: "Ajuda e manual", icone: "ajuda", descricao: "Manual de uso, rotina mensal, perguntas frequentes e o mapa das tabelas.", ajuda: "inicio" },
      { href: "/admin", label: "Administração", icone: "admin", descricao: "Usuários e permissões, configurações de cobrança, contas e importação.", ajuda: "admin", admin: true },
    ],
  },
];

export const COR_CLASSES: Record<Cor, { texto: string; fundo: string; borda: string; forte: string; suave: string }> = {
  indigo: { texto: "text-indigo-700", fundo: "bg-indigo-600", borda: "border-indigo-500", forte: "bg-indigo-600 text-white", suave: "bg-indigo-50 text-indigo-700" },
  emerald: { texto: "text-emerald-700", fundo: "bg-emerald-600", borda: "border-emerald-500", forte: "bg-emerald-600 text-white", suave: "bg-emerald-50 text-emerald-700" },
  amber: { texto: "text-amber-700", fundo: "bg-amber-500", borda: "border-amber-500", forte: "bg-amber-500 text-white", suave: "bg-amber-50 text-amber-800" },
  sky: { texto: "text-sky-700", fundo: "bg-sky-600", borda: "border-sky-500", forte: "bg-sky-600 text-white", suave: "bg-sky-50 text-sky-700" },
  rose: { texto: "text-rose-700", fundo: "bg-rose-600", borda: "border-rose-500", forte: "bg-rose-600 text-white", suave: "bg-rose-50 text-rose-700" },
  slate: { texto: "text-slate-700", fundo: "bg-slate-600", borda: "border-slate-500", forte: "bg-slate-700 text-white", suave: "bg-slate-100 text-slate-700" },
};

export function itemDaRota(pathname: string): { item: ItemMenu; grupo: GrupoMenu } | null {
  let melhor: { item: ItemMenu; grupo: GrupoMenu } | null = null;
  for (const grupo of GRUPOS) {
    for (const item of grupo.itens) {
      const casa = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(item.href + "/");
      if (casa && (!melhor || item.href.length > melhor.item.href.length)) melhor = { item, grupo };
    }
  }
  return melhor;
}
