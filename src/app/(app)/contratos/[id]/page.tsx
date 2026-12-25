import Link from "next/link";
import { notFound } from "next/navigation";
import { sessao, podeLancar } from "@/lib/auth";
import { opcoesContrato } from "@/lib/opcoes";
import { data, moeda, pct, LABEL_STATUS_CONTRATO } from "@/lib/format";
import { Titulo, Campo, Badge } from "@/components/ui";
import { ContratoCampos } from "@/components/ContratoCampos";
import { Documentos, type Anexo } from "@/components/Documentos";
import { atualizarContrato, novoValor, adicionarParte, removerParte, adicionarEvento, adicionarGarantia } from "../acoes";

export default async function Contrato({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, papel } = await sessao();
  const ed = podeLancar(papel);
  const { data: c } = await supabase.from("contrato").select(`*,
    contrato_unidade(unidade:unidade_id(id, codigo)),
    contrato_parte(id, papel, principal, pessoa:pessoa_id(id, nome, whatsapp, email)),
    contrato_valor(*), contrato_evento(*), garantia(*, pessoa:pessoa_id(nome)), reajuste(*)`).eq("id", id).single();
  if (!c) notFound();
  const o = await opcoesContrato(supabase);
  const { data: tipos } = await supabase.from("tipo_conta").select("codigo, nome").order("ordem");

  const valores = (c.contrato_valor as { id: string; conta: string; valor: number; vigencia_inicio: string; vigencia_fim: string | null; motivo: string; observacao: string | null }[])
    .sort((a, b) => a.conta.localeCompare(b.conta) || b.vigencia_inicio.localeCompare(a.vigencia_inicio));
  const { data: anexos } = await supabase.from("anexo").select("id, nome, categoria, descricao, tipo_mime, tamanho, criado_em")
    .eq("entidade", "contrato").eq("entidade_id", c.id).order("criado_em", { ascending: false });
  const partes = c.contrato_parte as unknown as { id: string; papel: string; principal: boolean; pessoa: { id: string; nome: string; whatsapp: string; email: string } }[];
  const unidades = c.contrato_unidade as unknown as { unidade: { id: string; codigo: string } }[];
  const reajustes = (c.reajuste as { id: string; data_base: string; percentual: number; indice_aplicado: string; valor_anterior: number; valor_novo: number; status: string }[])
    .sort((a, b) => b.data_base.localeCompare(a.data_base));

  return (
    <div className="flex flex-col gap-4">
      <Titulo acoes={<>
        <Link className="btn-sec" href={`/lancamentos?contrato=${c.id}`}>Lançamentos</Link>
        <Link className="btn-sec" href={`/documentos?contrato=${c.id}`}>Gerar documento</Link>
      </>}>
        Contrato {c.codigo ?? ""} <Badge valor={c.status} label={LABEL_STATUS_CONTRATO[c.status]} />
      </Titulo>

      <Documentos entidade="contrato" entidadeId={c.id} itens={(anexos ?? []) as Anexo[]} podeEnviar={ed} titulo="Documentos do contrato" />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="mb-2 font-semibold">Partes</h2>
          <ul className="text-sm">
            {partes.map((p) => (
              <li key={p.id} className="flex items-center gap-2">
                <span className="w-28 text-slate-500">{p.papel}{p.principal ? " *" : ""}</span>
                <Link className="link" href={`/pessoas/${p.pessoa.id}`}>{p.pessoa.nome}</Link>
                {ed && <form action={removerParte}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="contrato_id" value={c.id} /><button className="text-xs text-red-600">remover</button></form>}
              </li>
            ))}
          </ul>
          {ed && (
            <form action={adicionarParte} className="mt-3 flex flex-wrap items-end gap-2">
              <input type="hidden" name="contrato_id" value={c.id} />
              <Campo label="Pessoa"><select className="input" name="pessoa_id">{o.pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
              <Campo label="Papel"><select className="input" name="papel"><option value="locatario">Locatário</option><option value="fiador">Fiador</option><option value="contato_cobranca">Contato de cobrança</option><option value="testemunha">Testemunha</option><option value="procurador">Procurador</option></select></Campo>
              <label className="text-sm"><input type="checkbox" name="principal" /> principal</label>
              <button className="btn-sec">Adicionar</button>
            </form>
          )}
          <h2 className="mb-1 mt-4 font-semibold">Salas/apts</h2>
          <p className="text-sm">{unidades.map((u) => u.unidade.codigo).join(", ") || "—"}</p>
          {ed && <p className="mt-1 text-xs text-slate-500">Para trocar ou incluir salas/apts, abra “Dados e regras do contrato” abaixo.</p>}
        </div>

        <div className="card">
          <h2 className="mb-2 font-semibold">Valores e vigências</h2>
          <table className="tbl">
            <thead><tr><th>Conta</th><th className="num">Valor</th><th>De</th><th>Até</th><th>Motivo</th></tr></thead>
            <tbody>
              {valores.map((v) => (
                <tr key={v.id} className={v.vigencia_fim && v.vigencia_fim < new Date().toISOString().slice(0, 10) ? "text-slate-400" : ""}>
                  <td>{v.conta}</td><td className="num">{moeda(v.valor)}</td><td>{data(v.vigencia_inicio)}</td><td>{data(v.vigencia_fim) || "—"}</td><td>{v.motivo}{v.observacao ? ` · ${v.observacao}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {ed && (
            <form action={novoValor} className="mt-3 grid grid-cols-3 gap-2">
              <input type="hidden" name="contrato_id" value={c.id} />
              <Campo label="Conta"><select className="input" name="conta">{tipos?.map((t) => <option key={t.codigo} value={t.codigo}>{t.nome}</option>)}</select></Campo>
              <Campo label="Valor"><input className="input" name="valor" required /></Campo>
              <Campo label="Motivo"><select className="input" name="motivo"><option value="acordo">Acordo</option><option value="desconto">Desconto temporário</option><option value="reajuste">Reajuste</option><option value="inicial">Inicial</option></select></Campo>
              <Campo label="A partir de"><input className="input" type="date" name="vigencia_inicio" required /></Campo>
              <Campo label="Até (opcional)"><input className="input" type="date" name="vigencia_fim" /></Campo>
              <Campo label="Observação"><input className="input" name="observacao" /></Campo>
              <div className="col-span-3"><button className="btn-sec">Registrar novo valor</button> <span className="text-xs text-slate-500">Sem data final, encerra o valor anterior da mesma conta.</span></div>
            </form>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="mb-2 font-semibold">Reajustes</h2>
          {reajustes.length === 0 ? <p className="text-sm text-slate-500">Nenhum registrado. <Link className="link" href="/reajustes">Calcular</Link></p> : (
            <table className="tbl">
              <thead><tr><th>Data-base</th><th>Índice</th><th className="num">%</th><th className="num">De</th><th className="num">Para</th><th>Status</th></tr></thead>
              <tbody>{reajustes.map((r) => (
                <tr key={r.id}><td>{data(r.data_base)}</td><td>{r.indice_aplicado}</td><td className="num">{pct(r.percentual, 4)}</td><td className="num">{moeda(r.valor_anterior)}</td><td className="num">{moeda(r.valor_novo)}</td><td><Badge valor={r.status} /></td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
        <div className="card">
          <h2 className="mb-2 font-semibold">Garantias</h2>
          <ul className="text-sm">
            {(c.garantia as { id: string; tipo: string; valor: number; data_deposito: string; descricao: string; pessoa: { nome: string } | null }[]).map((g) => (
              <li key={g.id}>{g.tipo} {g.valor ? moeda(g.valor) : ""} {g.data_deposito ? `em ${data(g.data_deposito)}` : ""} {g.pessoa?.nome ?? ""} {g.descricao ?? ""}</li>
            ))}
          </ul>
          {ed && (
            <details className="mt-2"><summary className="link cursor-pointer text-sm">Adicionar garantia</summary>
              <form action={adicionarGarantia} className="mt-2 grid grid-cols-3 gap-2">
                <input type="hidden" name="contrato_id" value={c.id} />
                <Campo label="Tipo"><select className="input" name="tipo"><option value="caucao">Caução</option><option value="fiador">Fiador</option><option value="imovel">Imóvel</option><option value="seguro">Seguro</option><option value="titulo">Título</option></select></Campo>
                <Campo label="Valor"><input className="input" name="valor" /></Campo>
                <Campo label="Data do depósito"><input className="input" type="date" name="data_deposito" /></Campo>
                <Campo label="Correção"><input className="input" name="indice_correcao" placeholder="Poupança" /></Campo>
                <Campo label="Fiador"><select className="input" name="pessoa_id"><option value="">—</option>{o.pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
                <Campo label="Descrição"><input className="input" name="descricao" /></Campo>
                <div><button className="btn-sec">Salvar</button></div>
              </form>
            </details>
          )}
          <h2 className="mb-2 mt-4 font-semibold">Eventos</h2>
          <ul className="text-sm">
            {(c.contrato_evento as { id: string; tipo: string; data: string; descricao: string }[]).sort((a, b) => b.data.localeCompare(a.data)).map((e) => (
              <li key={e.id}>{data(e.data)} · {e.tipo} · {e.descricao}</li>
            ))}
          </ul>
          {ed && (
            <form action={adicionarEvento} className="mt-2 flex flex-wrap items-end gap-2">
              <input type="hidden" name="contrato_id" value={c.id} />
              <select className="input w-40" name="tipo"><option value="aditivo">Aditivo</option><option value="notificacao">Notificação</option><option value="vistoria">Vistoria</option><option value="rescisao_parcial">Rescisão parcial</option><option value="entrega_chaves">Entrega de chaves</option><option value="outro">Outro</option></select>
              <input className="input w-36" type="date" name="data" required />
              <input className="input flex-1" name="descricao" placeholder="Descrição" />
              <button className="btn-sec">Registrar</button>
            </form>
          )}
        </div>
      </div>

      <details className="card" open={false}>
        <summary className="cursor-pointer font-semibold">Dados e regras do contrato</summary>
        <form action={atualizarContrato} className="mt-3 flex flex-col gap-3">
          <fieldset disabled={!ed} className="contents">
            <input type="hidden" name="id" value={c.id} />
            <ContratoCampos c={c} {...o} salasSel={unidades.map((u) => u.unidade.id)} />
            {ed && <div><button className="btn">Salvar alterações</button></div>}
          </fieldset>
        </form>
      </details>
    </div>
  );
}
