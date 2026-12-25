"use client";
import { useState } from "react";
import { PAPEIS_ATO } from "@/lib/patrimonio";

export type Parte = { id: string; papel: string; nome: string; fracao: string | null; ordem: number };

/** Pessoas do ato, com o papel de cada uma e a fração escrita no registro. */
export function PartesCampos({ iniciais }: { iniciais: Parte[] }) {
  const [linhas, setLinhas] = useState(() => iniciais.map((p) => ({ ...p, chave: p.id })));
  const [prox, setProx] = useState(0);
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-slate-600">Partes</span>
      {linhas.map((l) => (
        <div key={l.chave} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="parte_id" value={l.id} />
          <select className="input !w-36" name="parte_papel" defaultValue={l.papel} aria-label="Papel">{Object.entries(PAPEIS_ATO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          <input className="input min-w-[12rem] flex-1 !w-auto" name="parte_nome" defaultValue={l.nome} placeholder="Nome" aria-label="Nome" />
          <input className="input !w-28" name="parte_fracao" defaultValue={l.fracao ?? ""} placeholder="fração" aria-label="Fração" />
          <button type="button" className="link text-xs" onClick={() => setLinhas(linhas.filter((x) => x.chave !== l.chave))}>retirar</button>
        </div>
      ))}
      <button type="button" className="link self-start text-sm" onClick={() => { setLinhas([...linhas, { id: "", chave: `n${prox}`, papel: "adquirente", nome: "", fracao: null, ordem: 0 }]); setProx(prox + 1); }}>+ Adicionar parte</button>
    </div>
  );
}
