"use client";
import { useState } from "react";

/**
 * Exclusão em dois passos, na própria tela (sem janela do navegador, que alguns
 * aplicativos de celular ignoram): o primeiro toque só mostra a pergunta.
 * Sem onConfirmar, o botão "Sim" envia o formulário em que está.
 */
export function BotaoConfirmar({ texto, pergunta, onConfirmar, textoSim = "Sim, excluir", className = "link text-xs text-rose-700" }: {
  texto: string; pergunta: string; textoSim?: string; onConfirmar?: () => void | Promise<void>; className?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  if (!aberto) return <button type="button" className={className} onClick={() => setAberto(true)}>{texto}</button>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 px-2 py-1 text-xs ring-1 ring-rose-200">
      <span className="text-rose-900">{pergunta}</span>
      <button
        type={onConfirmar ? "button" : "submit"}
        disabled={ocupado}
        className="rounded-md bg-rose-600 px-2.5 py-1 font-semibold text-white disabled:opacity-60"
        onClick={onConfirmar ? async () => { setOcupado(true); try { await onConfirmar(); } finally { setOcupado(false); setAberto(false); } } : undefined}>
        {textoSim}
      </button>
      <button type="button" className="rounded-md px-2.5 py-1 font-medium text-slate-700 ring-1 ring-slate-300" onClick={() => setAberto(false)}>Cancelar</button>
    </span>
  );
}
