// Ícones em linha (estilo "outline"), sem dependências externas.
const PATHS: Record<string, string> = {
  painel: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  lancamentos: "M4 5h16M4 10h16M4 15h10M4 20h7",
  cobrancas: "M4 6h16v12H4zM4 7l8 6 8-6",
  contratos: "M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6",
  reajustes: "M4 17l5-5 4 4 7-8M15 8h5v5",
  documentos: "M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4",
  imoveis: "M4 21V8l8-5 8 5v13M9 21v-6h6v6M8 10h.01M12 10h.01M16 10h.01",
  pessoas: "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M17 11a3 3 0 100-6M22 21v-1a5 5 0 00-4-4.9",
  indices: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  despesas: "M12 3v18M17 7H9.5a3 3 0 000 6h5a3 3 0 010 6H6",
  iptu: "M4 21V5l8-3 8 3v16M4 21h16M9 8h6M9 12h6M9 16h3",
  temporada: "M3 20h18M5 20V10l7-5 7 5v10M10 20v-5h4v5M12 2v1M4.2 5.2l.7.7M19.8 5.2l-.7.7",
  relatorios: "M4 20V4h16v16zM8 16v-4M12 16V8M16 16v-6",
  admin: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z",
  ajuda: "M12 22a10 10 0 100-20 10 10 0 000 20zM9.1 9a3 3 0 015.8 1c0 2-3 3-3 3M12 17h.01",
  sair: "M15 4h4v16h-4M10 17l5-5-5-5M15 12H3",
  menu: "M4 6h16M4 12h16M4 18h16",
  alerta: "M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z",
  check: "M5 12l5 5L20 7",
  relogio: "M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2",
  seta: "M5 12h14M13 6l6 6-6 6",
  patrimonio: "M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M2 10l10-7 10 7z",
  mapa: "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
};

export function Icone({ nome, className = "h-5 w-5" }: { nome: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={PATHS[nome] ?? PATHS.ajuda} />
    </svg>
  );
}
