import { sessao, podeLancar } from "@/lib/auth";
import { moeda, data, pct } from "@/lib/format";
import { Titulo, Campo, Vazio, Aviso } from "@/components/ui";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { CamposRateio } from "@/components/CamposRateio";
import { edificacaoAtual } from "@/lib/edificacao-atual";
import { ratear, areaRateio } from "@/lib/rateio";
import { CORES_EDIFICACAO } from "@/lib/cores-edificacao";
import { escolherEdificacao } from "../acoes-sessao";
import { salvarDespesa, excluirDespesa } from "./acoes";

type Despesa = {
  id: string; imovel_id: string; data: string; classe: string; historico: string; fornecedor: string | null; valor: number; rateavel: boolean;
  pagador_id: string | null;
  unidade: { codigo: string } | null;
  pagador: { pessoa: { nome: string } } | null;
  despesa_rateio: { valor: number; unidade: { codigo: string } }[];
};
const pctCurto = (v: number) => pct(v, Number.isInteger(v) ? 0 : 2);

type Dono = { imovel_id: string; percentual: number; proprietario: { id: string; pessoa: { nome: string } } };

export default async function Despesas({ searchParams }: { searchParams: Promise<{ ano?: string; classe?: string; erro?: string; ok?: string }> }) {
  const sp = await searchParams;
  const ano = Number(sp.ano ?? new Date().getFullYear()) || new Date().getFullYear();
  const { supabase, papel } = await sessao();
  const ed = podeLancar(papel);

  const { data: imoveis } = await supabase.from("imovel").select("id, nome").order("nome");
  const edif = await edificacaoAtual(imoveis);
  const nomeEdif = new Map((imoveis ?? []).map((i) => [i.id, i.nome]));

  let q = supabase.from("despesa").select("id, imovel_id, data, classe, historico, fornecedor, valor, rateavel, pagador_id, unidade:unidade_id(codigo), pagador:pagador_id(pessoa:pessoa_id(nome)), despesa_rateio(valor, unidade:unidade_id(codigo))")
    .gte("data", `${ano}-01-01`).lte("data", `${ano}-12-31`).order("data", { ascending: false });
  if (sp.classe) q = q.eq("classe", sp.classe);
  if (edif) q = q.eq("imovel_id", edif);
  const [{ data: despesasRaw }, { data: classes }, { data: unidades }, { data: donosRaw }, { data: pagadores }] = await Promise.all([
    q,
    supabase.from("classe_despesa").select("codigo, nome").order("nome"),
    edif ? supabase.from("unidade").select("id, codigo, area_total_m2, area_privativa_m2").eq("imovel_id", edif) : Promise.resolve({ data: [] }),
    supabase.from("imovel_proprietario").select("imovel_id, percentual, proprietario:proprietario_id(id, pessoa:pessoa_id(nome))"),
    supabase.from("proprietario").select("id, pessoa:pessoa_id(nome)").eq("ativo", true),
  ]);
  const despesas = (despesasRaw ?? []) as unknown as Despesa[];
  const donos = ((donosRaw ?? []) as unknown as Dono[]).sort((a, b) => Number(b.percentual) - Number(a.percentual));
  const donosDe = (imovel: string) => donos.filter((d) => d.imovel_id === imovel);
  const salas = ((unidades ?? []) as { id: string; codigo: string; area_total_m2: number | null; area_privativa_m2: number | null }[])
    .sort((a, b) => a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true }));

  const outrosPagadores = ((pagadores ?? []) as unknown as { id: string; pessoa: { nome: string } }[])
    .filter((p) => !edif || !donosDe(edif).some((o) => o.proprietario.id === p.id)).map((p) => ({ id: p.id, nome: p.pessoa.nome }));
  const nomeClasse = Object.fromEntries((classes ?? []).map((c) => [c.codigo, c.nome]));
  const somar = (lista: Despesa[]) => lista.reduce((s, d) => s + Number(d.valor), 0);
  const porClasse = despesas.reduce<Record<string, number>>((a, d) => { a[d.classe] = (a[d.classe] ?? 0) + Number(d.valor); return a; }, {});
  const total = somar(despesas);
  const porEdif = new Map<string, Despesa[]>();
  for (const d of despesas) porEdif.set(d.imovel_id, [...(porEdif.get(d.imovel_id) ?? []), d]);

  // Acerto entre proprietários das despesas rateadas entre eles: quanto cabe a cada um x quanto cada um pagou.
  const acerto = edif ? (() => {
    const lista = donosDe(edif);
    if (!lista.length) return [];
    const cabe = lista.map(() => 0);
    const pagou = lista.map(() => 0);
    for (const d of despesas.filter((x) => x.rateavel)) {
      ratear(Number(d.valor), lista.map((o) => Number(o.percentual))).forEach((v, i) => { cabe[i] += v; });
      const i = lista.findIndex((o) => o.proprietario.id === d.pagador_id);
      if (i >= 0) pagou[i] += Number(d.valor);
    }
    return lista.map((o, i) => ({ nome: o.proprietario.pessoa.nome, percentual: Number(o.percentual), cabe: cabe[i], pagou: pagou[i], saldo: pagou[i] - cabe[i] }));
  })() : [];
  const haRateadas = despesas.some((d) => d.rateavel);

  const descRateio = (d: Despesa) => {
    if (d.despesa_rateio.length)
      return [...d.despesa_rateio].sort((a, b) => a.unidade.codigo.localeCompare(b.unidade.codigo, "pt-BR", { numeric: true }))
        .map((r) => `${r.unidade.codigo}: ${moeda(r.valor)}`).join(" · ");
    if (d.rateavel) {
      const lista = donosDe(d.imovel_id);
      const partes = ratear(Number(d.valor), lista.map((o) => Number(o.percentual)));
      return lista.map((o, i) => `${o.proprietario.pessoa.nome.split(" ")[0]} ${pctCurto(Number(o.percentual))}: ${moeda(partes[i])}`).join(" · ");
    }
    return "";
  };

  const volta = <>{sp.classe && <input type="hidden" name="volta_classe" value={sp.classe} />}<input type="hidden" name="volta_ano" value={ano} /></>;

  const tabela = (lista: Despesa[], comEdif: boolean) => (
    <table className="tbl">
      <thead><tr><th>Data</th>{comEdif && <th>Imóvel</th>}<th>Classe</th><th>Histórico</th><th>Sala/apt</th><th>Pago por</th><th className="num">Valor</th><th>Rateio</th>{ed && <th></th>}</tr></thead>
      <tbody>
        {lista.map((d) => (
          <tr key={d.id}>
            <td>{data(d.data)}</td>
            {comEdif && <td>{nomeEdif.get(d.imovel_id)}</td>}
            <td>{nomeClasse[d.classe] ?? d.classe}</td>
            <td>{d.historico}{d.fornecedor ? ` · ${d.fornecedor}` : ""}</td>
            <td>{d.unidade?.codigo ?? (d.despesa_rateio.length ? "Rateada" : "Imóvel")}</td>
            <td>{d.pagador?.pessoa.nome}</td>
            <td className="num">{moeda(d.valor)}</td>
            <td className="text-xs">{descRateio(d)}</td>
            {ed && (
              <td><form action={excluirDespesa}><input type="hidden" name="id" value={d.id} />{volta}
                <BotaoConfirmar texto="excluir" pergunta={`Excluir “${d.historico}” (${moeda(d.valor)})?`} />
              </form></td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div>
      <Titulo>Despesas{edif ? ` · ${nomeEdif.get(edif)}` : ""}</Titulo>
      {sp.erro && <Aviso tipo="erro">{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}

      <form className="mb-3 flex flex-wrap items-end gap-2">
        <Campo label="Ano"><input className="input w-24" name="ano" defaultValue={ano} /></Campo>
        <Campo label="Classe"><select className="input" name="classe" defaultValue={sp.classe ?? ""}><option value="">Todas</option>{classes?.map((c) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}</select></Campo>
        <button className="btn-sec">Filtrar</button>
        <span className="pb-2 text-xs text-slate-500">{edif ? "Mostrando só este imóvel. Para ver todos, troque no menu lateral." : "Mostrando todos os imóveis. Escolha um no menu lateral para lançar e ver o rateio."}</span>
      </form>

      <div className="mb-4 flex flex-wrap gap-3 text-sm">
        {!edif && [...porEdif.entries()].map(([k, l]) => <span key={k} className="card px-3 py-2">{nomeEdif.get(k)}: <strong>{moeda(somar(l))}</strong></span>)}
        {edif && Object.entries(porClasse).map(([k, v]) => <span key={k} className="card px-3 py-2">{nomeClasse[k] ?? k}: <strong>{moeda(v)}</strong></span>)}
        <span className="card px-3 py-2">Total {ano}: <strong>{moeda(total)}</strong></span>
      </div>

      {ed && !edif && (imoveis?.length ?? 0) > 0 && (
        <div className="card mb-4">
          <p className="mb-2 text-sm text-slate-700">Para lançar uma despesa, escolha o imóvel:</p>
          <div className="flex flex-wrap gap-2">
            {imoveis!.map((i) => <form key={i.id} action={escolherEdificacao.bind(null, i.id)}><button className="btn-sec">{i.nome}</button></form>)}
          </div>
        </div>
      )}

      {ed && edif && (
        <details className="card mb-4" open={!!sp.erro}><summary className="cursor-pointer font-medium">Nova despesa em {nomeEdif.get(edif)}</summary>
          <form action={salvarDespesa} className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-6">
            <input type="hidden" name="imovel_id" value={edif} />{volta}
            <Campo label="Data"><input className="input" type="date" name="data" required /></Campo>
            <Campo label="Competência"><input className="input" type="month" name="competencia" /></Campo>
            <Campo label="Classe"><select className="input" name="classe">{classes?.map((c) => <option key={c.codigo} value={c.codigo}>{c.nome}</option>)}</select></Campo>
            <Campo label="Valor"><input className="input" name="valor" required inputMode="decimal" /></Campo>
            <Campo label="Sala/apt (opcional)"><select className="input" name="unidade_id"><option value="">Todo o imóvel</option>{salas.map((u) => <option key={u.id} value={u.id}>{u.codigo}</option>)}</select></Campo>
            <Campo label="Pago por"><select className="input" name="pagador_id"><option value="">—</option>
              <optgroup label="Proprietários do imóvel">{donosDe(edif).map((o) => <option key={o.proprietario.id} value={o.proprietario.id}>{o.proprietario.pessoa.nome}</option>)}</optgroup>
              {outrosPagadores.length > 0 && <optgroup label="Outros (a reembolsar)">{outrosPagadores.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</optgroup>}
            </select></Campo>
            <Campo label="Histórico" className="md:col-span-2"><input className="input" name="historico" required /></Campo>
            <Campo label="Fornecedor"><input className="input" name="fornecedor" /></Campo>
            <Campo label="Documento"><input className="input" name="documento" /></Campo>
            <Campo label="Meio"><select className="input" name="meio"><option value="pix">PIX</option><option value="boleto">Boleto</option><option value="ted">TED</option><option value="dinheiro">Dinheiro</option><option value="outro">Outro</option></select></Campo>
            <CamposRateio
              salas={salas.map((u) => ({ id: u.id, codigo: u.codigo, area: areaRateio(u) }))}
              donos={donosDe(edif).map((o) => ({ nome: o.proprietario.pessoa.nome, percentual: Number(o.percentual) }))} />
            <div><button className="btn">Salvar</button></div>
          </form>
        </details>
      )}

      {edif && haRateadas && acerto.length > 0 && (
        <div className="card mb-4 overflow-x-auto">
          <h2 className="mb-2 font-semibold">Acerto entre proprietários · despesas rateadas em {ano}</h2>
          <table className="tbl">
            <thead><tr><th>Proprietário</th><th className="num">Percentual</th><th className="num">Cabe pagar</th><th className="num">Pagou</th><th className="num">Saldo</th></tr></thead>
            <tbody>
              {acerto.map((a) => (
                <tr key={a.nome}>
                  <td>{a.nome}</td><td className="num">{pctCurto(a.percentual)}</td><td className="num">{moeda(a.cabe)}</td><td className="num">{moeda(a.pagou)}</td>
                  <td className={`num font-semibold ${a.saldo > 0.004 ? "text-emerald-700" : a.saldo < -0.004 ? "text-rose-700" : ""}`}>{a.saldo > 0.004 ? `a receber ${moeda(a.saldo)}` : a.saldo < -0.004 ? `a pagar ${moeda(-a.saldo)}` : "quite"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500">Conta só as despesas lançadas com o rateio “Entre os proprietários”. O que foi pago por quem não é proprietário (a reembolsar) entra no “cabe pagar”, mas não no “pagou”.</p>
        </div>
      )}

      {!despesas.length ? <div className="card"><Vazio>Nenhuma despesa em {ano}{edif ? ` em ${nomeEdif.get(edif)}` : ""}.</Vazio></div>
        : edif ? <div className="card overflow-x-auto">{tabela(despesas, false)}</div>
        : [...porEdif.entries()].sort((a, b) => (nomeEdif.get(a[0]) ?? "").localeCompare(nomeEdif.get(b[0]) ?? "", "pt-BR", { numeric: true })).map(([k, l], i) => {
          const cor = CORES_EDIFICACAO[i % CORES_EDIFICACAO.length];
          return (
            <details key={k} data-edificacao open className={`card mb-5 overflow-hidden border-l-4 !p-0 ${cor.borda}`}>
              <summary className={`flex cursor-pointer flex-wrap items-center gap-3 px-4 py-3 ${cor.faixa}`}>
                <span className={`font-semibold ${cor.texto}`}>{nomeEdif.get(k)}</span>
                <span className="text-sm text-slate-600">{l.length} despesa(s) · {moeda(somar(l))}</span>
              </summary>
              <div className="overflow-x-auto p-4">{tabela(l, false)}</div>
            </details>
          );
        })}
    </div>
  );
}
