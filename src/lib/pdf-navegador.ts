// Leitura de PDF no navegador (pdf.js), carregada só quando uma tela precisa.
export async function pdfjs() {
  const lib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  return lib;
}

/** Texto de cada página (a camada de OCR do arquivo), com as quebras de linha. */
export async function textoDasPaginas(arquivo: File): Promise<string[]> {
  const { getDocument } = await pdfjs();
  const tarefa = getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()), isEvalSupported: false });
  try {
    const doc = await tarefa.promise;
    const paginas: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const { items } = await (await doc.getPage(i)).getTextContent();
      paginas.push(items.map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : " ") : "")).join("").replace(/\u0000/g, "").replace(/[ \t]+/g, " ").trim());
    }
    return paginas;
  } finally {
    await tarefa.destroy();
  }
}
