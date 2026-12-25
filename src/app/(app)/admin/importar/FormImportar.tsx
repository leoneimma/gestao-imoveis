"use client";
import { useActionState } from "react";
import { importarPlanilha, type Resultado } from "./acoes";

export function FormImportar() {
  const [res, acao, pendente] = useActionState<Resultado | null, FormData>(importarPlanilha, null);
  return (
    <form action={acao} className="card flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm"><span className="text-xs font-medium text-slate-600">Planilha (.xlsx)</span>
        <input type="file" name="arquivo" accept=".xlsx" required /></label>
      <label className="flex flex-col gap-1 text-sm"><span className="text-xs font-medium text-slate-600">Configuração (configuracao-da-importacao.json)</span>
        <input type="file" name="configuracao" accept=".json" required /></label>
      <div className="grid gap-2 md:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm"><span className="text-xs text-slate-600">Importar lançamentos até</span><input className="input" type="month" name="ate" defaultValue="2026-12" /></label>
      </div>
      <label className="text-sm"><input type="checkbox" name="substituir" /> Apagar os dados atuais e importar de novo</label>
      <div className="flex gap-2">
        <button className="btn-sec" name="modo" value="previa" disabled={pendente}>Pré-visualizar</button>
        <button className="btn" name="modo" value="importar" disabled={pendente}>{pendente ? "Processando..." : "Importar"}</button>
      </div>
      {res && (
        <div className={`rounded border px-3 py-2 text-sm ${res.ok ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}>
          <p className="font-medium">{res.mensagem}</p>
          {res.contagem && <p className="mt-1 text-xs">{Object.entries(res.contagem).map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>}
          {!!res.avisos?.length && <ul className="mt-2 list-disc pl-5 text-xs">{res.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>}
        </div>
      )}
    </form>
  );
}
