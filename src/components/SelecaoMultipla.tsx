"use client";

import { useEffect, useRef, useState } from "react";

type Opcao = { valor: string; rotulo: string };

/**
 * Lista suspensa com caixas de marcar: permite escolher vários valores.
 * Envia um campo `name` para cada valor marcado (nenhum marcado = todos).
 */
export function SelecaoMultipla({ name, opcoes, marcados, todos = "Todas", className = "" }: {
  name: string; opcoes: Opcao[]; marcados: string[]; todos?: string; className?: string;
}) {
  const [sel, setSel] = useState<string[]>(marcados.filter((m) => opcoes.some((o) => o.valor === m)));
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", esc); };
  }, [aberto]);

  const alternar = (v: string) => setSel((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]));
  const resumo = !sel.length ? todos
    : sel.length <= 2 ? opcoes.filter((o) => sel.includes(o.valor)).map((o) => o.rotulo).join(", ")
    : `${sel.length} selecionados`;

  return (
    <div ref={caixa} className={`relative ${className}`}>
      {sel.map((v) => <input key={v} type="hidden" name={name} value={v} />)}
      <button type="button" className="input flex min-w-[9rem] items-center justify-between gap-2 text-left" onClick={() => setAberto((a) => !a)} aria-expanded={aberto}>
        <span className="truncate">{resumo}</span><span className="text-xs text-slate-400">▾</span>
      </button>
      {aberto && (
        <div className="absolute z-30 mt-1 max-h-72 min-w-full overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
          <button type="button" className="mb-1 w-full rounded px-2 py-1 text-left text-xs text-indigo-700 hover:bg-indigo-50" onClick={() => setSel([])}>
            {todos} (limpar)
          </button>
          {opcoes.map((o) => (
            <label key={o.valor} className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded px-2 py-1 text-sm hover:bg-slate-50">
              <input type="checkbox" checked={sel.includes(o.valor)} onChange={() => alternar(o.valor)} /> {o.rotulo}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
