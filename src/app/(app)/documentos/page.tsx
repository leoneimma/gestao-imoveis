import Link from "next/link";
import { sessao, podeLancar } from "@/lib/auth";
import { camposDoModelo } from "@/lib/documento";
import { variaveisDoContrato } from "@/lib/contrato-doc-db";
import { Titulo, Campo, Aviso } from "@/components/ui";
import { salvarModelo } from "./acoes";

// Campos que mudam a concordância do texto: o usuário escolhe em vez de digitar.
// Formas: masculino, feminino, masculino plural, feminino plural.
const GENERO: Record<string, [string, string, string, string]> = {
  locatario_rotulo: ["LOCATÁRIO", "LOCATÁRIA", "LOCATÁRIOS", "LOCATÁRIAS"],
  o_locatario: ["o LOCATÁRIO", "a LOCATÁRIA", "os LOCATÁRIOS", "as LOCATÁRIAS"],
  O_locatario: ["O LOCATÁRIO", "A LOCATÁRIA", "Os LOCATÁRIOS", "As LOCATÁRIAS"],
  do_locatario: ["do LOCATÁRIO", "da LOCATÁRIA", "dos LOCATÁRIOS", "das LOCATÁRIAS"],
  ao_locatario: ["ao LOCATÁRIO", "à LOCATÁRIA", "aos LOCATÁRIOS", "às LOCATÁRIAS"],
  fiador_rotulo: ["FIADOR", "FIADORA", "FIADORES", "FIADORAS"], fiador_rotulo_min: ["fiador", "fiadora", "fiadores", "fiadoras"], fiador_artigo: ["o", "a", "os", "as"],
};
const OPCOES_GENERO = ["m", "f", "mp", "fp"] as const;
const LONGOS = ["locador_qualificacao", "locatario_qualificacao", "fiador_qualificacao", "condicao_especial", "dados_bancarios", "fiador_garantia"];

export default async function Documentos({ searchParams }: { searchParams: Promise<{ contrato?: string; modelo?: string; editar?: string }> }) {
  const sp = await searchParams;
  const { supabase, papel } = await sessao();
  const ed = podeLancar(papel);
  const [{ data: modelos }, { data: contratos }, { data: gerados }] = await Promise.all([
    supabase.from("modelo_documento").select("*").eq("ativo", true).order("nome"),
    supabase.from("contrato").select("id, codigo, status").neq("status", "encerrado").order("codigo"),
    supabase.from("documento_gerado").select("criado_em, dados, modelo:modelo_id(nome), contrato:contrato_id(codigo)").order("criado_em", { ascending: false }).limit(10),
  ]);
  const modelo = modelos?.find((m) => m.id === sp.modelo) ?? modelos?.[0];
  let vars: Record<string, string> = {};
  let erro: string | null = null;
  if (sp.contrato) {
    try { vars = (await variaveisDoContrato(supabase, sp.contrato)).vars; } catch (e) { erro = (e as Error).message; }
  }
  const campos = modelo ? camposDoModelo(modelo.conteudo).filter((c) => !GENERO[c]) : [];

  return (
    <div className="flex flex-col gap-4">
      <Titulo>Documentos</Titulo>
      <Aviso>
        Para gerar um contrato novo, cadastre-o primeiro em <Link className="link" href="/contratos/novo">Contratos › Novo contrato</Link> com status “Minuta”
        (sala, partes, valor, índices, início, prazo). Depois escolha-o aqui: os campos vêm preenchidos e podem ser ajustados antes de gerar o arquivo Word.
      </Aviso>
      <form className="card flex flex-wrap items-end gap-2">
        <Campo label="Modelo"><select className="input" name="modelo" defaultValue={modelo?.id}>{modelos?.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select></Campo>
        <Campo label="Contrato"><select className="input" name="contrato" defaultValue={sp.contrato ?? ""}><option value="">Escolha</option>{contratos?.map((c) => <option key={c.id} value={c.id}>{c.codigo ?? c.id.slice(0, 8)} ({c.status})</option>)}</select></Campo>
        <button className="btn-sec">Carregar dados</button>
      </form>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}

      {modelo && sp.contrato && !erro && (
        <form action="/api/documentos" method="post" className="card flex flex-col gap-3">
          <input type="hidden" name="modelo_id" value={modelo.id} />
          <input type="hidden" name="contrato_id" value={sp.contrato} />
          <h2 className="font-semibold">Campos do documento</h2>
          <div className="flex flex-wrap gap-4 text-sm">
            <GeneroSelect nome="Locatário" chaves={["locatario_rotulo", "o_locatario", "O_locatario", "do_locatario", "ao_locatario"]} vars={vars} />
            <GeneroSelect nome="Fiador" chaves={["fiador_rotulo", "fiador_rotulo_min", "fiador_artigo"]} vars={vars} />
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            {campos.map((c) => (
              <Campo key={c} label={c.replace(/_/g, " ")} className={LONGOS.includes(c) ? "md:col-span-3" : ""}>
                {LONGOS.includes(c)
                  ? <textarea className="input" rows={2} name={`v_${c}`} defaultValue={vars[c] ?? ""} />
                  : <input className={`input ${vars[c] ? "" : "border-amber-400"}`} name={`v_${c}`} defaultValue={vars[c] ?? ""} />}
              </Campo>
            ))}
          </div>
          <p className="text-xs text-slate-500">Campos em amarelo estão vazios. Campos de fiança e caução vazios fazem a cláusula correspondente sair do documento.</p>
          {ed && <div><button className="btn">Gerar arquivo Word</button></div>}
        </form>
      )}

      {!!gerados?.length && (
        <div className="card">
          <h2 className="mb-2 font-semibold">Últimos documentos gerados</h2>
          <ul className="text-sm">{gerados.map((g, i) => <li key={i}>{new Date(g.criado_em).toLocaleString("pt-BR")} · {(g.modelo as unknown as { nome: string } | null)?.nome} · {(g.contrato as unknown as { codigo: string } | null)?.codigo}</li>)}</ul>
        </div>
      )}

      {ed && (
        <details className="card" open={sp.editar === "1"}>
          <summary className="cursor-pointer font-semibold">Editar modelos</summary>
          <p className="my-2 text-xs text-slate-500">Use {"{{campo}}"} para dados e {"{{#campo}} ... {{/campo}}"} para trechos que só entram quando o campo tem valor. Linhas com “# ” viram título, “## ” seção, “___” linha de assinatura e “&gt;&gt; ” texto centralizado.</p>
          {modelos?.map((m) => (
            <form key={m.id} action={salvarModelo} className="mb-4 flex flex-col gap-2">
              <input type="hidden" name="id" value={m.id} />
              <div className="flex gap-2"><input className="input" name="nome" defaultValue={m.nome} /><input className="input w-48" name="tipo" defaultValue={m.tipo} /></div>
              <textarea className="input font-mono text-xs" rows={14} name="conteudo" defaultValue={m.conteudo} />
              <div><button className="btn-sec">Salvar modelo</button></div>
            </form>
          ))}
        </details>
      )}
    </div>
  );
}

function GeneroSelect({ nome, chaves, vars }: { nome: string; chaves: string[]; vars: Record<string, string> }) {
  const idx = Math.max(0, GENERO[chaves[0]].indexOf(vars[chaves[0]]));
  return (
    <fieldset className="flex items-center gap-2">
      <span className="text-xs text-slate-600">{nome}:</span>
      {/* O valor escolhido define todas as formas de concordância via script mínimo no servidor */}
      <select className="input w-44" name={`genero_${chaves[0]}`} defaultValue={OPCOES_GENERO[idx]} data-chaves={chaves.join(",")}>
        <option value="m">masculino</option><option value="f">feminino</option>
        <option value="mp">masculino plural</option><option value="fp">feminino plural</option>
      </select>
      {chaves.map((k) => <input key={k} type="hidden" name={`g_${k}`} value={GENERO[k].join("|")} />)}
    </fieldset>
  );
}
