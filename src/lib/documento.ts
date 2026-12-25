import { Document, Packer, Paragraph, TextRun, AlignmentType } from "docx";

/**
 * Preenche um modelo com marcadores {{campo}} e blocos condicionais
 * {{#campo}} ... {{/campo}} (incluídos só quando o campo tem valor).
 */
export function preencherModelo(modelo: string, vars: Record<string, string | null | undefined>) {
  let texto = modelo.replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, k, bloco) => (vars[k] ? bloco : ""));
  texto = texto.replace(/\{\{\^(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, k, bloco) => (vars[k] ? "" : bloco));
  const faltando = new Set<string>();
  texto = texto.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => {
    const v = vars[k];
    if (v === undefined || v === null || v === "") {
      faltando.add(k);
      return `[${k}]`;
    }
    return v;
  });
  return { texto: texto.replace(/\n{3,}/g, "\n\n").trim(), faltando: [...faltando] };
}

/** Campos usados por um modelo, na ordem em que aparecem. */
export function camposDoModelo(modelo: string) {
  const out: string[] = [];
  for (const m of modelo.matchAll(/\{\{[#^/]?\s*(\w+)\s*\}\}/g)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

const FONTE = "Arial";

function paragrafo(linha: string): Paragraph {
  if (linha.startsWith("# "))
    return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: linha.slice(2), bold: true, size: 26, font: FONTE })] });
  if (linha.startsWith("## "))
    return new Paragraph({ spacing: { before: 200, after: 100 }, children: [new TextRun({ text: linha.slice(3), bold: true, size: 22, font: FONTE })] });
  if (linha.startsWith(">> "))
    return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120 }, children: [new TextRun({ text: linha.slice(3), size: 22, font: FONTE })] });
  if (linha === "___")
    return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 480 }, children: [new TextRun({ text: "_______________________________________", size: 22, font: FONTE })] });
  const m = linha.match(/^((?:CLÁUSULA [^:]+|Parágrafo [^:]+|[A-ZÁÉÍÓÚÂÊÔÃÕÇ ]{4,}):)(.*)$/);
  const runs = m
    ? [new TextRun({ text: m[1], bold: true, size: 22, font: FONTE }), new TextRun({ text: m[2], size: 22, font: FONTE })]
    : [new TextRun({ text: linha, size: 22, font: FONTE })];
  return new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 120, line: 300 }, children: runs });
}

export async function gerarDocx(texto: string): Promise<Buffer> {
  const linhas = texto.split("\n").map((l) => l.trimEnd());
  const doc = new Document({
    sections: [{
      properties: { page: { margin: { top: 1418, bottom: 1134, left: 1701, right: 1134 } } },
      children: linhas.map((l) => (l === "" ? new Paragraph({}) : paragrafo(l))),
    }],
  });
  return Packer.toBuffer(doc);
}
