"use client";

import { useTransition } from "react";

type Edif = { id: string; nome: string; apelido: string | null; alugado: boolean };

/** Escolha do imóvel, no topo do menu. Vale para todas as telas e fica guardada no aparelho. */
export function SeletorEdificacao({ edificacoes, atual, escolher }: { edificacoes: Edif[]; atual: string; escolher: (id: string) => Promise<void> }) {
  const [pendente, iniciar] = useTransition();
  if (edificacoes.length < 2) return null;
  return (
    <div className="px-5 pb-4">
      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-indigo-200/70" htmlFor="seletor-edif">
        Imóvel {pendente && <span className="normal-case text-indigo-100">· carregando…</span>}
      </label>
      <select
        id="seletor-edif"
        value={atual}
        disabled={pendente}
        onChange={(e) => { const v = e.target.value; iniciar(() => escolher(v)); }}
        className={`w-full rounded-lg border px-3 py-2 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
          atual ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-white/20 bg-white/10 text-white"
        }`}
      >
        <option value="" className="text-slate-900">Todos os imóveis</option>
        {([["Alugados", true], ["Não alugados", false]] as const).map(([titulo, alugado]) => {
          const lista = edificacoes.filter((e) => e.alugado === alugado);
          return lista.length > 0 && (
            <optgroup key={titulo} label={titulo} className="text-slate-900">
              {lista.map((e) => <option key={e.id} value={e.id} className="text-slate-900">{e.apelido ? `${e.nome} · ${e.apelido}` : e.nome}</option>)}
            </optgroup>
          );
        })}
      </select>
    </div>
  );
}
