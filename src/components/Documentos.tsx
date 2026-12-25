"use client";
import { useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { registrarAnexo, removerAnexo } from "@/lib/acoes-anexos";
import { BotaoConfirmar } from "./BotaoConfirmar";
import { CATEGORIAS, LIMITE_BYTES, TIPOS_ACEITOS, nomeCategoria, type EntidadeDoc } from "@/lib/categorias-documento";

export type Anexo = { id: string; nome: string | null; categoria: string; descricao: string | null; tipo_mime: string | null; tamanho: number | null; criado_em: string };

const tamanhoFmt = (b: number | null) => (!b ? "" : b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Quadro de documentos com categoria (PDF e fotos), guardados em área privada. */
export function Documentos({ entidade, entidadeId, itens, podeEnviar, titulo = "Documentos" }: {
  entidade: EntidadeDoc; entidadeId: string; itens: Anexo[]; podeEnviar: boolean; titulo?: string;
}) {
  const categorias = CATEGORIAS[entidade];
  const [categoria, setCategoria] = useState(categorias[0].valor);
  const [descricao, setDescricao] = useState("");
  const [status, setStatus] = useState("");
  const [enviando, setEnviando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);

  async function enviar(arquivos: File[]) {
    if (!arquivos.length || enviando) return;
    setEnviando(true);
    let ok = 0;
    for (const arq of arquivos) {
      const tipo = arq.type || (/\.hei[cf]$/i.test(arq.name) ? "image/heic" : "");
      if (!TIPOS_ACEITOS.includes(tipo)) { setStatus(`${arq.name}: envie PDF ou foto (JPG, PNG, HEIC).`); continue; }
      if (arq.size > LIMITE_BYTES) { setStatus(`${arq.name}: passa de 20 MB.`); continue; }
      setStatus(`Enviando ${arq.name}...`);
      const nome = arq.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.\-]+/g, "_");
      const caminho = `${entidade}/${entidadeId}/${Date.now()}-${nome}`;
      const { error } = await supabaseBrowser().storage.from("documentos").upload(caminho, arq, { contentType: tipo });
      if (error) { setStatus(`Não foi possível enviar ${arq.name}: ${error.message}`); continue; }
      try {
        await registrarAnexo({ entidade, entidadeId, caminho, nome: arq.name, categoria, descricao, tipoMime: tipo, tamanho: arq.size });
        ok++;
      } catch (e) {
        setStatus(`Não foi possível registrar ${arq.name}: ${(e as Error).message}`);
      }
    }
    setEnviando(false);
    if (ok) { setStatus(`${ok} documento(s) guardado(s).`); setDescricao(""); }
    if (input.current) input.current.value = "";
  }

  const grupos = categorias.map((c) => ({ ...c, docs: itens.filter((i) => i.categoria === c.valor) })).filter((g) => g.docs.length);
  const outros = itens.filter((i) => !categorias.some((c) => c.valor === i.categoria));

  return (
    <div className="card">
      <h2 className="mb-2 flex items-center gap-2 font-semibold"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />{titulo}</h2>
      {itens.length === 0 ? <p className="text-sm text-slate-500">Nenhum documento guardado ainda.</p> : (
        <div className="space-y-2">
          {[...grupos, ...(outros.length ? [{ valor: "_", nome: "Outros", docs: outros }] : [])].map((g) => (
            <div key={g.valor}>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{g.nome}</div>
              <ul className="mt-1 space-y-1 text-sm">
                {g.docs.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-2">
                    <span className={`badge ${d.tipo_mime === "application/pdf" ? "bg-rose-100 text-rose-800" : "bg-sky-100 text-sky-800"}`}>{d.tipo_mime === "application/pdf" ? "PDF" : "Foto"}</span>
                    <a className="link" href={`/api/anexos/${d.id}`} target="_blank" rel="noopener">{d.descricao || d.nome || nomeCategoria(entidade, d.categoria)}</a>
                    <span className="text-xs text-slate-400">{new Date(d.criado_em).toLocaleDateString("pt-BR")} {tamanhoFmt(d.tamanho)}</span>
                    {podeEnviar && (
                      <BotaoConfirmar texto="remover" pergunta={`Excluir "${d.descricao || d.nome}"? O arquivo será apagado.`} onConfirmar={() => removerAnexo(d.id)} />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      {podeEnviar && (
        <div
          onDragOver={(ev) => { ev.preventDefault(); setArrastando(true); }}
          onDragLeave={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node)) setArrastando(false); }}
          onDrop={(ev) => { ev.preventDefault(); setArrastando(false); enviar([...ev.dataTransfer.files]); }}
          className={`mt-3 rounded-xl border-2 border-dashed p-3 text-sm transition-colors ${arrastando ? "border-indigo-500 bg-indigo-50" : "border-slate-200"}`}>
          <p className={`mb-2 text-center text-xs ${arrastando ? "font-semibold text-indigo-700" : "text-slate-500"}`}>
            {arrastando ? "Solte aqui para enviar na categoria escolhida" : "Arraste os arquivos para cá ou use o botão"}
          </p>
          <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1"><span className="text-xs font-medium text-slate-600">Categoria</span>
            <select className="input" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              {categorias.map((c) => <option key={c.valor} value={c.valor}>{c.nome}</option>)}
            </select>
          </label>
          <label className="flex flex-1 flex-col gap-1"><span className="text-xs font-medium text-slate-600">Descrição (opcional)</span>
            <input className="input" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="ex.: RG frente e verso" />
          </label>
          <label className={`btn cursor-pointer ${enviando ? "opacity-60" : ""}`}>
            Enviar arquivo ou foto
            <input ref={input} type="file" multiple accept="application/pdf,image/*" className="hidden" onChange={(ev) => enviar([...(ev.target.files ?? [])])} disabled={enviando} />
          </label>
          </div>
        </div>
      )}
      {status && <p className="mt-2 text-xs text-slate-600">{status}</p>}
      <p className="mt-2 text-xs text-slate-400">PDF ou foto, até 20 MB cada. No celular, dá para tirar a foto na hora. Área privada: só quem acessa o sistema consegue abrir.</p>
    </div>
  );
}
