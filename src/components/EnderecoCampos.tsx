"use client";
import { useEffect, useRef, useState } from "react";
import { numeroNaFaixa } from "@/lib/cep-faixa";

type End = {
  cep?: string | null; logradouro?: string | null; numero?: string | null; complemento?: string | null;
  bairro?: string | null; municipio_nome?: string | null; uf?: string | null; municipio_ibge?: number | null;
};
type Opcao = { cep: string; logradouro: string; complemento: string; bairro: string; municipio_nome: string; uf: string; municipio_ibge: number | null };

/** Evento para outro componente (ex.: "Colar dados") preencher o endereço deste formulário. */
export const EVENTO_ENDERECO = "endereco:preencher";

async function pegarJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url);
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

const fmtCep = (c: string) => (c.length === 8 ? `${c.slice(0, 5)}-${c.slice(5)}` : c);

/** Campos de endereço: o CEP preenche a rua, e a rua (com cidade e UF) encontra o CEP. */
export function EnderecoCampos({ inicial }: { inicial?: End }) {
  const [e, setE] = useState<End>(inicial ?? {});
  const [status, setStatus] = useState("");
  const [opcoes, setOpcoes] = useState<Opcao[]>([]);
  const raiz = useRef<HTMLDivElement>(null);
  const set = (k: keyof End) => (ev: React.ChangeEvent<HTMLInputElement>) => setE({ ...e, [k]: ev.target.value });

  async function porCep(atual: End) {
    const cep = (atual.cep ?? "").replace(/\D/g, "");
    if (cep.length !== 8) return;
    setStatus("Consultando CEP...");
    const j = await pegarJson<End>(`/api/cep?cep=${cep}`);
    if (!j || !("uf" in j)) return setStatus("CEP não encontrado");
    setE({
      ...atual, ...j,
      // O que veio digitado/colado e o CEP não traz continua valendo.
      logradouro: j.logradouro || atual.logradouro, bairro: j.bairro || atual.bairro,
      numero: atual.numero, complemento: atual.complemento,
    });
    setOpcoes([]);
    setStatus("");
  }

  async function porLogradouro(atual: End) {
    if ((atual.cep ?? "").replace(/\D/g, "").length === 8) return;
    if (!atual.logradouro || !atual.municipio_nome || !atual.uf) {
      return setStatus("Informe rua, município e UF para buscar o CEP");
    }
    setStatus("Buscando CEP...");
    const q = new URLSearchParams({ logradouro: atual.logradouro, cidade: atual.municipio_nome, uf: atual.uf });
    const lista = (await pegarJson<Opcao[]>(`/api/cep?${q}`)) ?? [];
    if (!Array.isArray(lista) || !lista.length) { setOpcoes([]); return setStatus("Nenhum CEP encontrado para esse endereço"); }
    const doBairro = atual.bairro ? lista.filter((o) => o.bairro.toLowerCase() === atual.bairro!.toLowerCase()) : [];
    let candidatos = doBairro.length ? doBairro : lista;
    const num = parseInt(atual.numero ?? "", 10);
    if (num > 0) {
      const naFaixa = candidatos.filter((o) => numeroNaFaixa(o.complemento, num));
      if (naFaixa.length) candidatos = naFaixa;
    }
    if (candidatos.length === 1) {
      escolher(candidatos[0], atual);
    } else {
      setOpcoes(candidatos);
      setStatus(`${candidatos.length} CEPs para esta rua: escolha abaixo`);
    }
  }

  function escolher(o: Opcao, atual: End = e) {
    setE({ ...atual, cep: o.cep, logradouro: o.logradouro || atual.logradouro, bairro: atual.bairro || o.bairro, municipio_nome: o.municipio_nome, uf: o.uf, municipio_ibge: o.municipio_ibge });
    setOpcoes([]);
    setStatus("");
  }

  // Recebe o endereço identificado pelo "Colar dados" do mesmo formulário.
  useEffect(() => {
    const ouvir = (ev: Event) => {
      const { form, endereco } = (ev as CustomEvent<{ form: HTMLFormElement; endereco: End }>).detail;
      if (!raiz.current || raiz.current.closest("form") !== form) return;
      const novo = { ...e, ...Object.fromEntries(Object.entries(endereco).filter(([, v]) => v)) } as End;
      setE(novo);
      if ((novo.cep ?? "").replace(/\D/g, "").length === 8) porCep(novo);
      else if (novo.logradouro && novo.municipio_nome && novo.uf) porLogradouro(novo);
    };
    window.addEventListener(EVENTO_ENDERECO, ouvir);
    return () => window.removeEventListener(EVENTO_ENDERECO, ouvir);
  });

  const c = "flex flex-col gap-1 text-sm";
  const l = "text-xs font-medium text-slate-600";
  const semCep = (e.cep ?? "").replace(/\D/g, "").length !== 8;
  return (
    <div ref={raiz} className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <label className={c}><span className={l}>CEP</span>
          <input className="input" name="cep" value={e.cep ?? ""} onChange={set("cep")} onBlur={() => porCep(e)} placeholder="só números" /></label>
        <label className={`${c} md:col-span-3`}><span className={l}>Logradouro</span>
          <input className="input" name="logradouro" value={e.logradouro ?? ""} onChange={set("logradouro")} /></label>
        <label className={c}><span className={l}>Número</span>
          <input className="input" name="numero" value={e.numero ?? ""} onChange={set("numero")} /></label>
        <label className={c}><span className={l}>Complemento</span>
          <input className="input" name="complemento" value={e.complemento ?? ""} onChange={set("complemento")} /></label>
        <label className={`${c} md:col-span-2`}><span className={l}>Bairro</span>
          <input className="input" name="bairro" value={e.bairro ?? ""} onChange={set("bairro")} /></label>
        <label className={`${c} md:col-span-3`}><span className={l}>Município</span>
          <input className="input" name="municipio_nome" value={e.municipio_nome ?? ""} onChange={set("municipio_nome")}
            onBlur={() => semCep && e.logradouro && e.uf && porLogradouro(e)} /></label>
        <label className={c}><span className={l}>UF</span>
          <input className="input" name="uf" maxLength={2} value={e.uf ?? ""} onChange={(ev) => setE({ ...e, uf: ev.target.value.toUpperCase() })}
            onBlur={() => semCep && e.logradouro && e.municipio_nome && porLogradouro(e)} /></label>
        <input type="hidden" name="municipio_ibge" value={e.municipio_ibge ?? ""} />
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {semCep && <button type="button" className="link" onClick={() => porLogradouro(e)}>Buscar CEP pelo endereço</button>}
        {status && <span className="text-slate-500">{status}</span>}
      </div>
      {opcoes.length > 0 && (
        <ul className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 text-sm">
          {opcoes.map((o) => (
            <li key={o.cep + o.complemento}>
              <button type="button" className="flex w-full gap-3 px-3 py-1.5 text-left hover:bg-indigo-50" onClick={() => escolher(o)}>
                <span className="font-medium tabular-nums">{fmtCep(o.cep)}</span>
                <span>{o.logradouro}{o.complemento ? ` (${o.complemento})` : ""}</span>
                <span className="text-slate-500">{o.bairro}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
