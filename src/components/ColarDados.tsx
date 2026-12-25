"use client";
import { useRef, useState } from "react";
import { cpfCnpj } from "@/lib/format";
import { identificarPessoa } from "@/lib/colar-pessoa";
import { identificarEdificacao } from "@/lib/colar-edificacao";
import { EVENTO_ENDERECO } from "./EnderecoCampos";

const ROTULO: Record<string, string> = {
  tipo: "Tipo", nome: "Nome", apelido: "Apelido", nome_curto: "Saudação", documento: "CPF/CNPJ", rg: "RG", nacionalidade: "Nacionalidade",
  estado_civil: "Estado civil", profissao: "Profissão", filiacao_1: "Filiação 1", filiacao_2: "Filiação 2", email: "E-mail", whatsapp: "WhatsApp", telefone: "Telefone",
  observacao: "Observação",
  cep: "CEP", logradouro: "Logradouro", numero: "Número", complemento: "Complemento", bairro: "Bairro", municipio_nome: "Município", uf: "UF",
};
const ENDERECO: string[] = ["cep", "logradouro", "numero", "complemento", "bairro", "municipio_nome", "uf"];

const MODOS = {
  pessoa: {
    ler: (t: string) => identificarPessoa(t) as { dados: Record<string, string | undefined>; sobra: string[] },
    dica: "Cole a qualificação do contrato, uma ficha ou uma assinatura de e-mail",
    exemplo: "Ex.: FULANA DE TAL, brasileira, solteira, dentista, CPF 000.000.000-00, RG 1234567 SSP/RS, residente na Rua X, nº 100, apto 2, bairro Centro, Santo Ângelo/RS, CEP 98801-000, e-mail fulana@exemplo.com, (55) 99999-0000",
  },
  edificacao: {
    ler: (t: string) => {
      // O nome do prédio no texto é o apelido; o codinome sai da rua e do número.
      const { dados: { nome, ...dados }, sobra } = identificarEdificacao(t);
      return { dados: { ...dados, apelido: nome } as Record<string, string | undefined>, sobra };
    },
    dica: "Cole o trecho da escritura, matrícula, anúncio ou e-mail com o nome e o endereço do prédio",
    exemplo: "Ex.: Edifício Primavera, prédio comercial, situado na Rua das Flores, nº 100, bairro Centro, Santo Ângelo/RS, CEP 98801-640",
  },
};

/** Área para colar um texto (contrato, ficha, escritura ou e-mail) e preencher o formulário sozinho. */
export function ColarDados({ modo = "pessoa" }: { modo?: keyof typeof MODOS }) {
  const cfg = MODOS[modo];
  const [texto, setTexto] = useState("");
  const [resultado, setResultado] = useState<{ campos: [string, string][]; sobra: string[] } | null>(null);
  const raiz = useRef<HTMLDivElement>(null);

  function identificar() {
    const form = raiz.current?.closest("form");
    if (!form || !texto.trim()) return;
    const { dados, sobra } = cfg.ler(texto);
    if (dados.documento) dados.documento = cpfCnpj(dados.documento);
    for (const [k, v] of Object.entries(dados)) {
      if (ENDERECO.includes(k) || !v) continue;
      const el = form.elements.namedItem(k);
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) el.value = v;
    }
    const endereco = Object.fromEntries(ENDERECO.filter((k) => dados[k]).map((k) => [k, dados[k]]));
    window.dispatchEvent(new CustomEvent(EVENTO_ENDERECO, { detail: { form, endereco } }));
    setResultado({ campos: Object.keys(ROTULO).filter((k) => dados[k]).map((k) => [ROTULO[k], dados[k]!]), sobra });
  }

  return (
    <div ref={raiz} className="rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-indigo-900">Colar dados</span>
        <span className="text-xs text-indigo-700">{cfg.dica}</span>
      </div>
      <textarea className="input min-h-24 w-full bg-white" value={texto} onChange={(ev) => setTexto(ev.target.value)}
        placeholder={cfg.exemplo} />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" className="btn" onClick={identificar} disabled={!texto.trim()}>Identificar e preencher</button>
        {resultado && <button type="button" className="link text-sm" onClick={() => { setTexto(""); setResultado(null); }}>Limpar</button>}
      </div>
      {resultado && (
        <div className="mt-3 text-sm">
          {resultado.campos.length === 0 ? <p className="text-amber-800">Não consegui identificar nenhum dado. Confira o texto colado.</p> : (
            <>
              <p className="mb-1 text-emerald-800">Preenchi {resultado.campos.length} campo(s). Confira abaixo antes de salvar:</p>
              <div className="flex flex-wrap gap-1.5">
                {resultado.campos.map(([k, v]) => (
                  <span key={k} className="rounded-full bg-white px-2.5 py-0.5 text-xs ring-1 ring-emerald-200"><b className="text-slate-600">{k}:</b> {v}</span>
                ))}
              </div>
            </>
          )}
          {resultado.sobra.length > 0 && (
            <p className="mt-2 text-xs text-amber-800">Não identificado: {resultado.sobra.join(" · ")}</p>
          )}
        </div>
      )}
    </div>
  );
}
