"use client";
import { useState } from "react";

type Opcao = { id: string; nome: string };

/** Um ou mais proprietários (pessoas já cadastradas) com o percentual de cada um. */
export function ProprietariosCampos({ pessoas }: { pessoas: Opcao[] }) {
  const [linhas, setLinhas] = useState<{ n: number; pct: string }[]>([{ n: 0, pct: "100" }]);
  const [prox, setProx] = useState(1);
  const total = linhas.reduce((s, l) => s + (Number(l.pct.replace(/\./g, "").replace(",", ".")) || 0), 0);
  const ok = Math.abs(total - 100) < 0.001;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium text-slate-600">Proprietários</span>
      {linhas.map((l) => (
        <div key={l.n} className="flex flex-wrap items-center gap-2">
          <select className="input min-w-[16rem] flex-1" name="prop_pessoa_id" defaultValue="">
            <option value="">— escolha a pessoa —</option>
            {pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          <input className="input w-24" name="prop_percentual" inputMode="decimal" placeholder="ex.: 33,5" value={l.pct} aria-label="Percentual"
            onChange={(ev) => setLinhas(linhas.map((x) => (x.n === l.n ? { ...x, pct: ev.target.value } : x)))} />
          <span className="text-sm text-slate-500">%</span>
          {linhas.length > 1 && (
            <button type="button" className="link text-sm" onClick={() => setLinhas(linhas.filter((x) => x.n !== l.n))}>remover</button>
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn-sec text-sm" onClick={() => { setLinhas([...linhas, { n: prox, pct: "" }]); setProx(prox + 1); }}>+ Adicionar proprietário</button>
        <span className={`text-sm ${ok ? "text-emerald-700" : "text-amber-700"}`}>Total: {total.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}%{ok ? "" : " (deve somar 100%)"}</span>
      </div>
      <p className="text-xs text-slate-500">Só aparecem pessoas já cadastradas. Se faltar alguém, cadastre primeiro em Pessoas.</p>
    </div>
  );
}
