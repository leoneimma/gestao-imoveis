import Link from "next/link";
import { sessao, podeLancar } from "@/lib/auth";
import { moeda, data, competencia, inicioMes, addMeses, nomesLocatarios } from "@/lib/format";
import { Titulo, Campo, Badge, Vazio, Aviso } from "@/components/ui";
import { gerarMes, novoLancamento, registrarPagamento, alterarStatus, desfazerPagamento } from "./acoes";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { edificacaoAtual } from "@/lib/edificacao-atual";
import { SelecaoMultipla } from "@/components/SelecaoMultipla";

export default async function Lancamentos({ searchParams }: { searchParams: Promise<{ comp?: string; contrato?: string | string[]; situacao?: string; sala?: string | string[]; erro?: string; ok?: string }> }) {
  const sp = await searchParams;
  // Sala/apt e contrato aceitam vários valores (?sala=a&sala=b).
  const lista = (v?: string | string[]) => (Array.isArray(v) ? v : v ? [v] : []).filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  const salasSel = lista(sp.sala);
  const contratosSel = lista(sp.contrato);
  const { supabase, papel } = await sessao();
  const ed = podeLancar(papel);
  // Filtrando por contrato ou sala/apt sem mês escolhido, mostra todos os meses.
  const comp = sp.comp ? `${sp.comp}-01` : contratosSel.length || salasSel.length ? null : addMeses(inicioMes(), -1);

  const [{ data: edificacoes }, { data: salas }] = await Promise.all([
    supabase.from("imovel").select("id, nome").order("nome"),
    supabase.from("unidade").select("id, codigo, imovel_id").order("codigo"),
  ]);
  // Imóvel escolhido no menu (vazio = todas).
  const edif = await edificacaoAtual(edificacoes);
  const variasEdif = (edificacoes ?? []).length > 1 && !edif;
  const nomeEdif = new Map((edificacoes ?? []).map((e) => [e.id, e.nome]));
  const salasOrdenadas = (salas ?? []).filter((u) => !edif || u.imovel_id === edif)
    .sort((a, b) => (variasEdif ? (nomeEdif.get(a.imovel_id) ?? "").localeCompare(nomeEdif.get(b.imovel_id) ?? "", "pt-BR") : 0)
      || a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true }));
  const rotuloSala = (u: { codigo: string; imovel_id: string }) => (variasEdif ? `${nomeEdif.get(u.imovel_id)} · ${u.codigo}` : u.codigo);
  let q = supabase.from("vw_lancamento_saldo").select("*").order("unidade_codigo").order("competencia").order("conta");
  if (comp) q = q.eq("competencia", comp);
  if (contratosSel.length) q = q.in("contrato_id", contratosSel);
  if (salasSel.length) q = q.in("unidade_id", salasSel);
  if (edif) q = q.in("unidade_id", salasOrdenadas.map((u) => u.id));
  if (sp.situacao === "abertos") q = q.in("situacao", ["aberto", "parcial"]);
  const [{ data: lancs }, { data: contratos }, { data: tipos }, { data: contas }] = await Promise.all([
    q,
    (edif ? supabase.from("contrato").select("id, codigo").eq("imovel_id", edif) : supabase.from("contrato").select("id, codigo"))
      .in("status", ["ativo", "em_desocupacao"]).order("codigo"),
    supabase.from("tipo_conta").select("codigo, nome").order("ordem"),
    supabase.from("conta_bancaria").select("id, banco, descricao, titular:titular_id(nome)").eq("ativa", true),
  ]);

  const idsContratos = [...new Set((lancs ?? []).map((l) => l.contrato_id).filter(Boolean))] as string[];
  const { data: partes } = idsContratos.length
    ? await supabase.from("contrato_parte").select("contrato_id, papel, principal, pessoa:pessoa_id(nome)").eq("papel", "locatario").in("contrato_id", idsContratos)
    : { data: [] };
  // Pagamentos que quitaram os lançamentos mostrados.
  const idsLanc = (lancs ?? []).map((l) => l.id as string);
  const { data: alocs } = idsLanc.length
    ? await supabase.from("pagamento_alocacao").select("pagamento_id, lancamento_id, valor").in("lancamento_id", idsLanc)
    : { data: [] };
  const idsPag = [...new Set((alocs ?? []).map((a) => a.pagamento_id))];
  const { data: pagamentos } = idsPag.length
    ? await supabase.from("pagamento").select("id, data, valor, valor_retido, meio, observacao, criado_em, pagador:pagador_id(nome), pagamento_alocacao(valor, lancamento:lancamento_id(competencia, conta, unidade:unidade_id(codigo)))")
        .in("id", idsPag).order("data", { ascending: false }).order("criado_em", { ascending: false })
    : { data: [] };
  const admin = papel === "admin";
  const filtros = (): URLSearchParams => {
    const q = new URLSearchParams();
    salasSel.forEach((v) => q.append("sala", v));
    contratosSel.forEach((v) => q.append("contrato", v));
    if (sp.situacao) q.set("situacao", sp.situacao);
    return q;
  };
  const volta = (() => { const q = filtros(); if (sp.comp) q.set("comp", sp.comp); return q.toString(); })();
  type ParteLoc = { contrato_id: string; papel: string; principal: boolean; pessoa: { nome: string } | null };
  const locatariosDe = (contratoId: string | null) =>
    contratoId ? nomesLocatarios(((partes ?? []) as unknown as ParteLoc[]).filter((p) => p.contrato_id === contratoId)) : "";

  const tot = (lancs ?? []).filter((l) => !["rateio", "isento", "cancelado"].includes(l.situacao));
  const somaDevido = tot.reduce((s, l) => s + Number(l.valor), 0);
  const somaPago = tot.reduce((s, l) => s + Number(l.valor_pago), 0);
  const compStr = comp?.slice(0, 7) ?? "";
  const linkMes = (c: string) => {
    const q = filtros();
    q.set("comp", c.slice(0, 7));
    return `/lancamentos?${q}`;
  };
  const hoje = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <Titulo acoes={ed && comp && (
        <form action={gerarMes}><input type="hidden" name="competencia" value={comp} /><button className="btn">Gerar lançamentos de {competencia(comp)}</button></form>
      )}>Lançamentos</Titulo>

      {sp.erro && <Aviso tipo="erro">{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}
      <form className="mb-3 flex flex-wrap items-end gap-2">
        <Campo label="Competência"><input className="input" type="month" name="comp" defaultValue={compStr} /></Campo>
        <Campo label="Sala/apt"><SelecaoMultipla name="sala" marcados={salasSel} opcoes={salasOrdenadas.map((u) => ({ valor: u.id, rotulo: rotuloSala(u) }))} /></Campo>
        <Campo label="Contrato"><SelecaoMultipla name="contrato" todos="Todos" marcados={contratosSel} opcoes={(contratos ?? []).map((c) => ({ valor: c.id, rotulo: c.codigo ?? c.id.slice(0, 8) }))} /></Campo>
        <Campo label="Situação"><select className="input" name="situacao" defaultValue={sp.situacao ?? ""}><option value="">Todas</option><option value="abertos">Em aberto</option></select></Campo>
        <button className="btn-sec">Filtrar</button>
        {comp && <>
          <Link className="link text-sm" href={linkMes(addMeses(comp, -1))}>‹ mês anterior</Link>
          <Link className="link text-sm" href={linkMes(addMeses(comp, 1))}>próximo ›</Link>
        </>}
      </form>

      <form className="card overflow-x-auto">
        {!lancs?.length ? <Vazio>Nenhum lançamento{comp ? ` em ${competencia(comp)}` : ""}. {ed && comp ? "Use o botão Gerar lançamentos." : ""}</Vazio> : (
          <table className="tbl">
            <thead><tr>{ed && <th></th>}<th>Sala/apt</th><th>Locatário(s)</th><th>Contrato</th><th>Competência</th><th>Conta</th><th>Vencimento</th><th className="num">Valor</th><th className="num">Pago</th><th className="num">Saldo</th><th>Situação</th></tr></thead>
            <tbody>
              {lancs.map((l) => (
                <tr key={l.id}>
                  {ed && <td><input type="checkbox" name="lanc" value={l.id} /></td>}
                  <td>{l.unidade_codigo}</td>
                  <td className="max-w-[16rem]">{locatariosDe(l.contrato_id) || <span className="text-slate-400">{l.status === "rateio" ? "Uso do proprietário" : "—"}</span>}</td>
                  <td>{l.contrato_id ? <Link className="link" href={`/contratos/${l.contrato_id}`}>{l.contrato_codigo ?? "ver"}</Link> : l.descricao}</td>
                  <td>{competencia(l.competencia)}</td><td>{l.conta}</td>
                  <td className={l.vencimento < hoje && ["aberto", "parcial"].includes(l.situacao) ? "text-red-700" : ""}>{data(l.vencimento)}</td>
                  <td className="num">{moeda(l.valor)}</td><td className="num">{moeda(l.valor_pago)}</td><td className="num">{moeda(l.saldo)}</td>
                  <td><Badge valor={l.situacao} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>{ed && <td></td>}<td colSpan={6}>Total a receber (sem rateios e isentos)</td><td className="num">{moeda(somaDevido)}</td><td className="num">{moeda(somaPago)}</td><td className="num">{moeda(somaDevido - somaPago)}</td><td></td></tr>
            </tfoot>
          </table>
        )}

        {ed && !!lancs?.length && (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <fieldset className="rounded border border-slate-200 p-3 md:col-span-2">
              <legend className="px-1 text-sm font-medium">Registrar pagamento dos marcados</legend>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                <Campo label="Data"><input className="input" type="date" name="data" defaultValue={hoje} /></Campo>
                <Campo label="Valor bruto quitado"><input className="input" name="valor" placeholder="vazio = saldo dos marcados" /></Campo>
                <Campo label="Meio"><select className="input" name="meio"><option value="pix">PIX</option><option value="ted">TED</option><option value="deposito">Depósito</option><option value="boleto">Boleto</option><option value="dinheiro">Dinheiro</option><option value="imobiliaria">Repasse imobiliária</option><option value="outro">Outro</option></select></Campo>
                <Campo label="Taxa retida (imobiliária)"><input className="input" name="valor_retido" placeholder="0,00" /></Campo>
                <Campo label="Conta de destino" className="md:col-span-2"><select className="input" name="conta_destino_id"><option value="">{contas?.length ? "—" : "Nenhuma conta cadastrada"}</option>{contas?.map((c) => <option key={c.id} value={c.id}>{c.banco} · {(c.titular as unknown as { nome: string }).nome} {c.descricao ?? ""}</option>)}</select></Campo>
                <Campo label="Observação" className="md:col-span-2"><input className="input" name="observacao" /></Campo>
              </div>
              <input type="hidden" name="volta" value={volta} />
              <button formAction={registrarPagamento} className="btn mt-2">Registrar pagamento</button>
              <p className="mt-1 text-xs text-slate-500">Deixe o valor em branco para quitar todo o saldo dos marcados. O valor é distribuído entre os lançamentos marcados, do vencimento mais antigo para o mais novo. Para a sala/apt administrada por imobiliária, informe o valor bruto e a taxa retida: a taxa vira despesa do contrato.</p>
            </fieldset>
            <fieldset className="rounded border border-slate-200 p-3">
              <legend className="px-1 text-sm font-medium">Alterar situação dos marcados</legend>
              <select className="input mb-2" name="status"><option value="isento">Isento</option><option value="cancelado">Cancelado</option><option value="aberto">Reabrir</option></select>
              <button formAction={alterarStatus} className="btn-sec">Aplicar</button>
            </fieldset>
          </div>
        )}
      </form>

      {ed && !contas?.length && (
        <p className="mt-2 text-xs text-slate-500">
          Não há contas bancárias cadastradas para o campo “Conta de destino”.{" "}
          {admin ? <Link className="link" href="/admin#contas">Cadastrar conta bancária</Link> : "Peça ao administrador para cadastrar em Administração."}
        </p>
      )}

      {!!pagamentos?.length && (
        <div className="card mt-4 overflow-x-auto">
          <h2 className="mb-2 flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />Pagamentos destes lançamentos</h2>
          <table className="tbl">
            <thead><tr><th>Data</th><th>Pagador</th><th className="num">Valor</th><th className="num">Taxa retida</th><th>Meio</th><th>Quitou</th><th></th></tr></thead>
            <tbody>
              {pagamentos.map((p) => {
                const itens = p.pagamento_alocacao as unknown as { valor: number; lancamento: { competencia: string; conta: string; unidade: { codigo: string } | null } | null }[];
                return (
                  <tr key={p.id}>
                    <td>{data(p.data)}</td>
                    <td>{(p.pagador as unknown as { nome: string } | null)?.nome ?? "—"}</td>
                    <td className="num">{moeda(p.valor)}</td>
                    <td className="num">{Number(p.valor_retido) ? moeda(p.valor_retido) : ""}</td>
                    <td>{p.meio}</td>
                    <td className="text-xs text-slate-600">{itens.map((a) => `${a.lancamento?.unidade?.codigo ?? ""} ${a.lancamento?.conta ?? ""} ${competencia(a.lancamento?.competencia)} (${moeda(a.valor)})`).join(" · ")}</td>
                    <td>
                      {admin && (
                        <form action={desfazerPagamento}>
                          <input type="hidden" name="pagamento_id" value={p.id} />
                          <input type="hidden" name="volta" value={volta} />
                          <BotaoConfirmar texto="Desfazer" textoSim="Sim, desfazer" pergunta={`Desfazer o pagamento de ${moeda(p.valor)} de ${data(p.data)}? Os lançamentos quitados por ele voltam a ficar em aberto.`} />
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!admin && <p className="mt-2 text-xs text-slate-500">Para desfazer um pagamento, fale com o administrador.</p>}
        </div>
      )}

      {ed && (
        <details className="card mt-4"><summary className="cursor-pointer font-medium">Novo lançamento avulso</summary>
          <form action={novoLancamento} className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-6">
            <Campo label="Sala/apt"><select className="input" name="unidade_id" defaultValue={salasSel.length === 1 ? salasSel[0] : ""}><option value="">— (a do contrato)</option>{salasOrdenadas.map((u) => <option key={u.id} value={u.id}>{rotuloSala(u)}</option>)}</select></Campo>
            <Campo label="Contrato"><select className="input" name="contrato_id"><option value="">—</option>{contratos?.map((c) => <option key={c.id} value={c.id}>{c.codigo ?? c.id.slice(0, 8)}</option>)}</select></Campo>
            <Campo label="Conta"><select className="input" name="conta">{tipos?.map((t) => <option key={t.codigo} value={t.codigo}>{t.nome}</option>)}</select></Campo>
            <Campo label="Competência"><input className="input" type="month" name="competencia" required defaultValue={compStr} /></Campo>
            <Campo label="Vencimento"><input className="input" type="date" name="vencimento" required /></Campo>
            <Campo label="Valor"><input className="input" name="valor" required /></Campo>
            <Campo label="Descrição"><input className="input" name="descricao" /></Campo>
            <div><button className="btn">Lançar</button></div>
          </form>
        </details>
      )}
    </div>
  );
}
