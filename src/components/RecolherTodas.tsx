"use client";

/** Botões para abrir ou recolher todos os imóveis de uma vez. */
export function RecolherTodas() {
  const todas = (abrir: boolean) => document.querySelectorAll<HTMLDetailsElement>("details[data-edificacao]").forEach((d) => { d.open = abrir; });
  return (
    <div className="flex gap-2">
      <button type="button" className="btn-sec text-sm" onClick={() => todas(false)}>Recolher todas</button>
      <button type="button" className="btn-sec text-sm" onClick={() => todas(true)}>Expandir todas</button>
    </div>
  );
}
