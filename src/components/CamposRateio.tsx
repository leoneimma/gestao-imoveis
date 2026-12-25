"use client";

import { useState } from "react";
import { numero } from "@/lib/format";

type Sala = { id: string; codigo: string; area: number };
type Dono = { nome: string; percentual: number };

/** Escolha do rateio da despesa: nenhum, por área entre salas/apts do imóvel, ou entre os proprietários. */
export function CamposRateio({ salas, donos }: { salas: Sala[]; donos: Dono[] }) {
  const [modo, setModo] = useState("nenhum");
  const [todas, setTodas] = useState(true);
  const opcao = (v: string, rotulo: string, desc: string) => (
    <label className={`flex cursor-pointer gap-2 rounded-lg border px-3 py-2 text-sm ${modo === v ? "border-indigo-400 bg-indigo-50" : "border-slate-200"}`}>
      <input type="radio" name="modo_rateio" value={v} checked={modo === v} onChange={() => setModo(v)} className="mt-0.5" />
      <span><span className="font-medium text-slate-800">{rotulo}</span><span className="block text-xs text-slate-500">{desc}</span></span>
    </label>
  );
  const somaDonos = donos.reduce((s, d) => s + d.percentual, 0);
  return (
    <div className="col-span-2 md:col-span-6">
      <span className="text-xs font-medium text-slate-600">Rateio</span>
      <div className="mt-1 grid gap-2 md:grid-cols-3">
        {opcao("nenhum", "Sem rateio", "Fica no imóvel, ou só na sala/apt escolhida acima.")}
        {opcao("area", "Por área entre as salas/apts", "Cada sala/apt paga a parte da sua área.")}
        {opcao("proprietarios", "Entre os proprietários", donos.length ? donos.map((d) => `${d.nome} ${numero(d.percentual, 3)}%`).join(" · ") : "Nenhum proprietário cadastrado.")}
      </div>
      {modo === "area" && (
        <div className="mt-2 rounded-lg bg-slate-50 p-3 text-sm">
          <label className="font-medium"><input type="checkbox" name="rateio_todas" checked={todas} onChange={(e) => setTodas(e.target.checked)} /> Todas as salas/apts deste imóvel ({salas.length})</label>
          {!todas && (
            <div className="mt-2 flex flex-wrap gap-3">
              {salas.map((s) => (
                <label key={s.id} className={s.area > 0 ? "" : "text-slate-400"} title={s.area > 0 ? `${numero(s.area)} m²` : "Sem área cadastrada"}>
                  <input type="checkbox" name="rateio" value={s.id} disabled={s.area <= 0} /> {s.codigo}
                </label>
              ))}
            </div>
          )}
          {salas.some((s) => s.area <= 0) && <p className="mt-2 text-xs text-amber-700">Salas/apts sem área cadastrada: {salas.filter((s) => s.area <= 0).map((s) => s.codigo).join(", ")}. Elas não entram no rateio por área.</p>}
        </div>
      )}
      {modo === "proprietarios" && Math.abs(somaDonos - 100) > 0.01 && (
        <p className="mt-2 text-xs text-amber-700">Os percentuais dos proprietários somam {numero(somaDonos, 3)}%. Acerte para 100% em Imóveis e salas/apts.</p>
      )}
    </div>
  );
}
