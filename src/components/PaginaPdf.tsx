"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { pdfjs } from "@/lib/pdf-navegador";

/** Mostra uma página do PDF na própria tela, com troca de página e ampliação. */
export function PaginaPdf({ url, inicial }: { url: string; inicial: number }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [erro, setErro] = useState(false);
  const [pagina, setPagina] = useState(inicial);
  const [zoom, setZoom] = useState(1);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => setPagina(inicial), [inicial]);

  useEffect(() => {
    let ativo = true;
    let fechar = () => {};
    pdfjs()
      .then((lib) => {
        if (!ativo) return;
        const tarefa = lib.getDocument({ url, isEvalSupported: false });
        fechar = () => void tarefa.destroy();
        return tarefa.promise.then((d) => { if (ativo) setDoc(d); });
      })
      .catch(() => { if (ativo) setErro(true); });
    return () => { ativo = false; fechar(); };
  }, [url]);

  const total = doc?.numPages ?? 0;
  const atual = total ? Math.min(Math.max(pagina, 1), total) : pagina;

  useEffect(() => {
    if (!doc) return;
    let ativo = true;
    let cancelar = () => {};
    doc.getPage(atual).then((p) => {
      const c = canvas.current;
      if (!ativo || !c) return;
      // Desenha com o dobro da resolução para o texto ampliado continuar nítido.
      const viewport = p.getViewport({ scale: (1600 * Math.min(zoom, 2)) / p.getViewport({ scale: 1 }).width });
      c.width = viewport.width;
      c.height = viewport.height;
      const desenho = p.render({ canvasContext: c.getContext("2d")!, viewport });
      cancelar = () => desenho.cancel();
      return desenho.promise;
    }).catch((e) => { if (ativo && e?.name !== "RenderingCancelledException") setErro(true); });
    return () => { ativo = false; cancelar(); };
  }, [doc, atual, zoom]);

  const botao = "rounded border border-slate-300 bg-white px-2.5 py-1 text-sm disabled:opacity-40";
  if (erro) return <p className="p-4 text-sm text-slate-600">Não consegui mostrar o PDF aqui. Recarregue a página ou use “Abrir em outra aba”.</p>;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className={botao} disabled={atual <= 1} onClick={() => setPagina(atual - 1)} aria-label="Página anterior">‹</button>
        <span>Página {atual}{total ? ` de ${total}` : ""}</span>
        <button type="button" className={botao} disabled={!total || atual >= total} onClick={() => setPagina(atual + 1)} aria-label="Próxima página">›</button>
        <span className="ml-auto" />
        <button type="button" className={botao} disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)} aria-label="Reduzir">−</button>
        <button type="button" className={botao} disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)} aria-label="Ampliar">+</button>
      </div>
      <div className="max-h-[80vh] overflow-auto rounded-lg border border-slate-300 bg-slate-100">
        {!doc && <p className="p-4 text-sm text-slate-500">Abrindo o PDF...</p>}
        <canvas ref={canvas} className={doc ? "block" : "hidden"} style={{ width: `${zoom * 100}%`, maxWidth: "none" }} />
      </div>
    </div>
  );
}
