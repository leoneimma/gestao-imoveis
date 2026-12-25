"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { textoDasPaginas } from "@/lib/pdf-navegador";
import { LIMITE_PDF, acharRegistro } from "@/lib/patrimonio";
import { registrarPdf } from "../acoes";

type Registro = { id: string; tipo: string; numero: string; nome: string; temPdf: boolean };
type Item = { chave: number; arquivo: File; registroId: string; estado: "espera" | "enviando" | "ok" | "erro"; aviso: string };

/** Envio de vários PDFs de uma vez; cada um é ligado ao registro pelo número que está no nome do arquivo. */
export function EnvioPdfs({ registros }: { registros: Registro[] }) {
  const [itens, setItens] = useState<Item[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const prox = useRef(0);
  const router = useRouter();
  const mudar = (chave: number, m: Partial<Item>) => setItens((l) => l.map((i) => (i.chave === chave ? { ...i, ...m } : i)));

  function adicionar(arquivos: File[]) {
    const novos = arquivos.map((arquivo): Item => {
      const chave = prox.current++;
      if (!/\.pdf$/i.test(arquivo.name)) return { chave, arquivo, registroId: "", estado: "erro", aviso: "não é PDF; não será enviado" };
      if (arquivo.size > LIMITE_PDF) return { chave, arquivo, registroId: "", estado: "erro", aviso: "passa de 50 MB; não será enviado" };
      const r = acharRegistro(arquivo.name, registros);
      return { chave, arquivo, registroId: r?.id ?? "", estado: "espera", aviso: !r ? "escolha o registro" : r.temPdf ? "este registro já tem PDF; este entra como mais um" : "" };
    });
    setItens((l) => [...l, ...novos]);
  }

  async function enviar() {
    setEnviando(true);
    for (const item of itens.filter((i) => i.registroId && (i.estado === "espera" || i.estado === "erro"))) {
      const { arquivo, registroId, chave } = item;
      try {
        mudar(chave, { estado: "enviando", aviso: "lendo o texto..." });
        let paginas: string[] = [];
        let semTexto = false;
        try { paginas = await textoDasPaginas(arquivo); } catch { semTexto = true; }
        mudar(chave, { aviso: "enviando..." });
        const nome = arquivo.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.\-]+/g, "_");
        const caminho = `${registroId}/${Date.now()}-${nome}`;
        const { error } = await supabaseBrowser().storage.from("patrimonio").upload(caminho, arquivo, { contentType: "application/pdf" });
        if (error) throw new Error(error.message);
        const r = await registrarPdf({ registroId, caminho, nome: arquivo.name, tamanho: arquivo.size, paginas });
        if (r.erro) throw new Error(r.erro);
        mudar(chave, { estado: "ok", aviso: semTexto ? "guardado, mas sem texto para a pesquisa" : `guardado, ${paginas.length} página(s)` });
      } catch (e) {
        mudar(chave, { estado: "erro", aviso: (e as Error).message });
      }
    }
    setEnviando(false);
    router.refresh();
  }

  const prontos = itens.filter((i) => i.registroId && (i.estado === "espera" || i.estado === "erro")).length;
  const guardados = itens.filter((i) => i.estado === "ok").length;
  const faltam = registros.filter((r) => !r.temPdf);
  return (
    <div className="flex flex-col gap-4">
      <div className="card">
        <div
          onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setArrastando(false); }}
          onDrop={(e) => { e.preventDefault(); setArrastando(false); if (!enviando) adicionar([...e.dataTransfer.files]); }}
          className={`rounded-xl border-2 border-dashed p-8 text-center text-sm ${arrastando ? "border-indigo-500 bg-indigo-50" : "border-slate-300"}`}>
          <p className="mb-3 text-slate-600">Arraste todos os PDFs para cá de uma vez. O sistema liga cada um ao registro pelo número no nome do arquivo.</p>
          <label className={`btn cursor-pointer ${enviando ? "opacity-60" : ""}`}>Escolher arquivos
            <input ref={input} type="file" multiple accept="application/pdf,.pdf" className="hidden" disabled={enviando} onChange={(e) => { adicionar([...(e.target.files ?? [])]); e.target.value = ""; }} />
          </label>
        </div>
        {itens.length > 0 && <>
          <div className="mt-4 overflow-x-auto"><table className="tbl">
            <thead><tr><th>Arquivo</th><th>Registro</th><th>Situação</th><th></th></tr></thead>
            <tbody>{itens.map((i) => (
              <tr key={i.chave}>
                <td className="break-all">{i.arquivo.name}</td>
                <td><select className="input min-w-[14rem]" aria-label={`Registro de ${i.arquivo.name}`} value={i.registroId} disabled={enviando || i.estado === "ok"} onChange={(e) => mudar(i.chave, { registroId: e.target.value, estado: "espera", aviso: "" })}><option value="">— escolha —</option>{registros.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}</select></td>
                <td className={i.estado === "erro" ? "text-red-700" : i.estado === "ok" ? "text-green-700" : "text-slate-600"}>{i.aviso || "pronto para enviar"}</td>
                <td>{i.estado !== "ok" && !enviando && <button type="button" className="link text-xs" onClick={() => setItens(itens.filter((x) => x.chave !== i.chave))}>tirar da lista</button>}</td>
              </tr>))}
            </tbody></table></div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className="btn" disabled={enviando || !prontos} onClick={enviar}>{enviando ? "Enviando..." : `Enviar ${prontos} arquivo(s)`}</button>
            <span className="text-sm text-slate-600">{guardados > 0 && `${guardados} guardado(s).`}{enviando && " Mantenha esta página aberta."}</span>
            {guardados > 0 && !enviando && <Link className="link text-sm" href="/patrimonio">Ver o patrimônio</Link>}
          </div>
        </>}
      </div>
      <div className="card text-sm">
        <h2 className="mb-2">Registros sem PDF ({faltam.length})</h2>
        {faltam.length ? <ul className="ml-5 list-disc">{faltam.map((r) => <li key={r.id}>{r.nome}</li>)}</ul> : <p className="text-slate-600">Todos os registros têm PDF.</p>}
      </div>
    </div>
  );
}
