import Link from "next/link";
import { sessao, podeLancar } from "@/lib/auth";
import { data, hojeBrasil } from "@/lib/format";
import { Titulo, Campo, Aviso } from "@/components/ui";
import { EnderecoCampos } from "@/components/EnderecoCampos";
import { ColarDados } from "@/components/ColarDados";
import { DocumentoCampo } from "@/components/DocumentoCampo";
import { Documentos, type Anexo } from "@/components/Documentos";
import { salvarPessoa, adicionarRepresentante, removerRepresentante } from "../acoes";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";

export default async function PessoaForm({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const { ok, erro } = await searchParams;
  const { supabase, papel } = await sessao();
  const nova = id === "nova";
  const admin = papel === "admin";
  const { data: p } = nova ? { data: null } : await supabase.from("pessoa").select("*").eq("id", id).single();
  const { data: contratos } = nova ? { data: [] } : await supabase
    .from("contrato_parte").select("papel, contrato:contrato_id(id, codigo, status)").eq("pessoa_id", id);
  const ro = !podeLancar(papel);
  type Rep = { id: string; cargo: string | null; principal: boolean; outro: { id: string; nome: string } | null };
  const [{ data: representantes }, { data: representa }, { data: pfs }] = nova ? [{ data: [] }, { data: [] }, { data: [] }] : await Promise.all([
    supabase.from("pessoa_representante").select("id, cargo, principal, outro:representante_id(id, nome)").eq("empresa_id", id),
    supabase.from("pessoa_representante").select("id, cargo, principal, outro:empresa_id(id, nome)").eq("representante_id", id),
    supabase.from("pessoa").select("id, nome").eq("tipo", "PF").neq("id", id).order("nome"),
  ]);
  const reps = (representantes ?? []) as unknown as Rep[];
  const { data: anexos } = nova ? { data: [] } : await supabase.from("anexo").select("id, nome, categoria, descricao, tipo_mime, tamanho, criado_em")
    .eq("entidade", "pessoa").eq("entidade_id", id).order("criado_em", { ascending: false });
  const empresas = (representa ?? []) as unknown as Rep[];

  return (
    <div>
      <Titulo>{nova ? "Nova pessoa" : p?.nome}{p?.data_obito && <> <span className="badge bg-slate-200 text-slate-700">óbito em {data(p.data_obito)}</span></>}</Titulo>
      {ok && <Aviso tipo="ok">Salvo.</Aviso>}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      <form action={salvarPessoa} className="card flex flex-col gap-4">
        <fieldset disabled={ro} className="contents">
          <input type="hidden" name="id" value={p?.id ?? ""} />
          {!ro && <ColarDados />}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
            <Campo label="Tipo"><select className="input" name="tipo" defaultValue={p?.tipo ?? "PF"}><option>PF</option><option>PJ</option></select></Campo>
            <Campo label="Nome completo / razão social" className="md:col-span-3"><input className="input" name="nome" required defaultValue={p?.nome ?? ""} /></Campo>
            <Campo label="Nome para saudação" className="md:col-span-2"><input className="input" name="nome_curto" defaultValue={p?.nome_curto ?? ""} /></Campo>
            <Campo label="CPF/CNPJ" className="md:col-span-2"><DocumentoCampo name="documento" inicial={p?.documento} /></Campo>
            <Campo label="RG"><input className="input" name="rg" defaultValue={p?.rg ?? ""} /></Campo>
            <Campo label="Nacionalidade"><input className="input" name="nacionalidade" defaultValue={p?.nacionalidade ?? "brasileira"} /></Campo>
            <Campo label="Profissão"><input className="input" name="profissao" defaultValue={p?.profissao ?? ""} /></Campo>
            <Campo label="Estado civil"><input className="input" name="estado_civil" defaultValue={p?.estado_civil ?? ""} /></Campo>
            <Campo label="Filiação 1 (em geral, a mãe)" className="md:col-span-3"><input className="input" name="filiacao_1" defaultValue={p?.filiacao_1 ?? ""} /></Campo>
            <Campo label="Filiação 2 (em geral, o pai)" className="md:col-span-3"><input className="input" name="filiacao_2" defaultValue={p?.filiacao_2 ?? ""} /></Campo>
            <Campo label="E-mail" className="md:col-span-2"><input className="input" type="email" name="email" defaultValue={p?.email ?? ""} /></Campo>
            <Campo label="WhatsApp (DDD + número)" className="md:col-span-2"><input className="input" name="whatsapp" defaultValue={p?.whatsapp ?? ""} /></Campo>
            <Campo label="Telefone" className="md:col-span-2"><input className="input" name="telefone" defaultValue={p?.telefone ?? ""} /></Campo>
          </div>
          <EnderecoCampos inicial={p ?? undefined} />
          <Campo label="Observação"><textarea className="input" rows={2} name="observacao" defaultValue={p?.observacao ?? ""} /></Campo>
          {/* Óbito: aparece para todos quando há data, mas só o administrador altera. Sem data, só ele vê o link para registrar.
              Fica por último e fora da tecla Tab, para não ser preenchido sem querer. */}
          {p?.data_obito ? <Campo label="Data de óbito" className="w-full sm:max-w-xs"><input className="input" type="date" name="data_obito" tabIndex={-1} max={hojeBrasil()} defaultValue={p.data_obito} disabled={!admin} /></Campo>
            : admin && p?.tipo !== "PJ" && (
              <details>
                <summary className="link w-fit cursor-pointer text-sm" tabIndex={-1}>Registrar óbito</summary>
                <Campo label="Data de óbito (só pessoa física)" className="mt-2 w-full sm:max-w-xs"><input className="input" type="date" name="data_obito" tabIndex={-1} max={hojeBrasil()} /></Campo>
              </details>
            )}
          {!ro && <div><button className="btn">Salvar</button></div>}
        </fieldset>
      </form>
      {!nova && <div className="mt-4"><Documentos entidade="pessoa" entidadeId={id} itens={(anexos ?? []) as Anexo[]} podeEnviar={!ro} /></div>}
      {!nova && p?.tipo === "PJ" && (
        <div className="card mt-4">
          <h2 className="mb-2 font-semibold">Representantes</h2>
          <p className="mb-2 text-xs text-slate-500">Pessoas físicas que assinam pela empresa. O representante principal entra na qualificação dos contratos (“neste ato representada por…”).</p>
          {reps.length === 0 ? <p className="text-sm text-slate-500">Nenhum representante cadastrado.</p> : (
            <ul className="mb-3 space-y-1 text-sm">
              {reps.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2">
                  <Link className="link" href={`/pessoas/${r.outro?.id}`}>{r.outro?.nome}</Link>
                  {r.cargo && <span className="text-slate-500">· {r.cargo}</span>}
                  {r.principal && <span className="badge bg-indigo-100 text-indigo-800">principal</span>}
                  {!ro && (
                    <form action={removerRepresentante}>
                      <input type="hidden" name="id" value={r.id} /><input type="hidden" name="empresa_id" value={id} />
                      <BotaoConfirmar texto="remover" pergunta={`Remover ${r.outro?.nome} como representante?`} />
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!ro && (
            <form action={adicionarRepresentante} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="empresa_id" value={id} />
              <Campo label="Pessoa física"><select className="input min-w-[16rem]" name="representante_id" required>{(pfs ?? []).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
              <Campo label="Cargo / qualidade"><input className="input" name="cargo" placeholder="sócio-administrador" /></Campo>
              <label className="flex items-center gap-1 pb-2 text-sm"><input type="checkbox" name="principal" defaultChecked={reps.length === 0} /> principal</label>
              <button className="btn-sec">Adicionar</button>
              <Link className="link pb-2 text-sm" href="/pessoas/nova">Cadastrar nova pessoa física</Link>
            </form>
          )}
        </div>
      )}
      {!nova && empresas.length > 0 && (
        <div className="card mt-4">
          <h2 className="mb-2 font-semibold">Representa</h2>
          <ul className="space-y-1 text-sm">
            {empresas.map((r) => (
              <li key={r.id}><Link className="link" href={`/pessoas/${r.outro?.id}`}>{r.outro?.nome}</Link>{r.cargo && <span className="text-slate-500"> · {r.cargo}</span>}{r.principal && <span className="ml-2 badge bg-indigo-100 text-indigo-800">principal</span>}</li>
            ))}
          </ul>
        </div>
      )}
      {!!contratos?.length && (
        <div className="card mt-4">
          <h2 className="mb-2 font-semibold">Contratos</h2>
          <ul className="text-sm">
            {contratos.map((c, i) => {
              const ct = c.contrato as unknown as { id: string; codigo: string; status: string };
              return <li key={i}><Link className="link" href={`/contratos/${ct.id}`}>{ct.codigo ?? ct.id.slice(0, 8)}</Link> · {c.papel} · {ct.status}</li>;
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
