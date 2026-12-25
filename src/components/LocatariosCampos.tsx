"use client";
import { useState } from "react";

type Opcao = { id: string; nome: string };

/** Escolha de um ou mais locatários, com a marcação de qual é o principal. */
export function LocatariosCampos({ pessoas }: { pessoas: Opcao[] }) {
  const [linhas, setLinhas] = useState<number[]>([0]);
  const [principal, setPrincipal] = useState(0);
  const [prox, setProx] = useState(1);

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-slate-600">Locatários</span>
      {linhas.map((n, i) => (
        <div key={n} className="flex flex-wrap items-center gap-2">
          <select className="input min-w-[16rem] flex-1" name="locatario_id" defaultValue="">
            <option value="">—</option>
            {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          <label className="flex items-center gap-1 text-sm text-slate-600">
            <input type="radio" name="locatario_principal" value={i} checked={principal === n} onChange={() => setPrincipal(n)} /> principal
          </label>
          {linhas.length > 1 && (
            <button type="button" className="link text-sm" onClick={() => {
              const resto = linhas.filter((x) => x !== n);
              setLinhas(resto);
              if (principal === n) setPrincipal(resto[0]);
            }}>remover</button>
          )}
        </div>
      ))}
      <div>
        <button type="button" className="btn-sec text-sm" onClick={() => { setLinhas([...linhas, prox]); setProx(prox + 1); }}>+ Adicionar locatário</button>
      </div>
      <p className="text-xs text-slate-500">O principal recebe a cobrança por padrão e aparece primeiro no contrato.</p>
    </div>
  );
}
