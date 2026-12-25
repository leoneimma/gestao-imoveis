import Link from "next/link";
import { sessao } from "@/lib/auth";
import { moeda, competencia, inicioMes, addMeses, data, nomesLocatarios } from "@/lib/format";
import { Titulo, LinkBtn, Campo } from "@/components/ui";
import { Icone } from "@/components/Icone";
import { edificacaoAtual } from "@/lib/edificacao-atual";
import { VIGENCIA, contratosDaSala, situacaoSala } from "@/lib/ocupacao";

type Filtros = { de?: string; ate?: string; sala?: string; conta?: string };
const FORA = ["rateio", "isento", "cancelado"];
const mesValido = (m?: string) => (m && /^\d{4}-\d{2}$/.test(m) ? `${m}-01` : null);

export default async function Painel({ searchParams }: { searchParams: Promise<Filtros> }) {
  const sp = await searchParams;
  const { supabase } = await sessao();
  const hoje = new Date().toISOString().slice(0, 10);
  const compAtual = addMeses(inicioMes(), -1); // competência vencida (cobrada no mês corrente)
  let de = mesValido(sp.de) ?? compAtual;
  let ate = mesValido(sp.ate) ?? (sp.de ? de : compAtual);
  if (ate < de) [de, ate] = [ate, de];
  const sala = sp.sala || "";
  const conta = sp.conta || "";
  const umMes = de === ate;
  const rotuloPeriodo = umMes ? competencia(de) : `${competencia(de)} a ${competencia(ate)}`;

  const [{ data: unidades }, { data: edificacoes }] = await Promise.all([
    supabase.from("unidade").select(`id, codigo, situacao, imovel_id, contrato_unidade(contrato:contrato_id(${VIGENCIA}))`).order("codigo"),
    supabase.from("imovel").select("id, nome").order("nome"),
  ]);
  const edif = await edificacaoAtual(edificacoes);
  const variasEdif = (edificacoes ?? []).length > 1 && !edif;
  const nomeEdif = new Map((edificacoes ?? []).map((e) => [e.id, e.nome]));
  const unidadesFiltro = (unidades ?? []).filter((u) => !edif || u.imovel_id === edif);
  const rotuloSala = new Map((unidades ?? []).map((u) => [u.id, variasEdif ? `${nomeEdif.get(u.imovel_id)} · ${u.codigo}` : u.codigo]));
  const idsEdif = unidadesFiltro.map((u) => u.id);

  let qPer = supabase.from("vw_lancamento_saldo").select("unidade_id, unidade_codigo, contrato_id, responsavel_id, conta, valor, valor_pago, saldo, situacao, vencimento")
    .gte("competencia", de).lte("competencia", ate).limit(5000);
  let qAbe = supabase.from("vw_lancamento_saldo").select("id, unidade_id, unidade_codigo, contrato_id, responsavel_id, conta, competencia, vencimento, saldo, situacao")
    .in("situacao", ["aberto", "parcial"]).lt("vencimento", hoje).order("vencimento").limit(5000);
  if (sala) { qPer = qPer.eq("unidade_id", sala); qAbe = qAbe.eq("unidade_id", sala); }
  else if (edif) { qPer = qPer.in("unidade_id", idsEdif); qAbe = qAbe.in("unidade_id", idsEdif); }
  if (conta) { qPer = qPer.eq("conta", conta); qAbe = qAbe.eq("conta", conta); }

  const [{ data: periodo }, { data: vencidos0 }, { data: contratos }, { data: tipos }] = await Promise.all([
    qPer,
    qAbe,
    supabase.from("contrato").select("id, codigo, inicio, mes_base_reajuste, status").in("status", ["ativo", "em_desocupacao"]),
    supabase.from("tipo_conta").select("codigo, nome").order("ordem"),
  ]);

  const todos = [...(periodo ?? []), ...(vencidos0 ?? [])];
  const idsPessoas = [...new Set(todos.map((l) => l.responsavel_id).filter(Boolean))] as string[];
  const idsContratos = [...new Set(todos.map((l) => l.contrato_id).filter(Boolean))] as string[];
  const [{ data: pessoas }, { data: partes }] = await Promise.all([
    idsPessoas.length ? supabase.from("pessoa").select("id, nome").in("id", idsPessoas) : Promise.resolve({ data: [] as { id: string; nome: string }[] }),
    idsContratos.length
      ? supabase.from("contrato_parte").select("contrato_id, papel, principal, pessoa:pessoa_id(nome)").eq("papel", "locatario").in("contrato_id", idsContratos)
      : Promise.resolve({ data: [] }),
  ]);
  const nomePessoa = new Map((pessoas ?? []).map((p) => [p.id, p.nome as string]));
  const partesPorContrato = new Map<string, { papel: string; principal: boolean; pessoa: { nome: string } | null }[]>();
  for (const p of (partes ?? []) as unknown as { contrato_id: string; papel: string; principal: boolean; pessoa: { nome: string } | null }[]) {
    partesPorContrato.set(p.contrato_id, [...(partesPorContrato.get(p.contrato_id) ?? []), p]);
  }
  const locatario = (l: { contrato_id: string | null; responsavel_id: string | null }) =>
    (l.contrato_id && nomesLocatarios(partesPorContrato.get(l.contrato_id))) || (l.responsavel_id && nomePessoa.get(l.responsavel_id)) || "—";
  const locatariosSala = new Map<string, Set<string>>();
  for (const l of periodo ?? []) {
    if (!l.unidade_id || !(l.contrato_id || l.responsavel_id) || FORA.includes(l.situacao)) continue;
    const set = locatariosSala.get(l.unidade_id) ?? new Set<string>();
    set.add(locatario(l));
    locatariosSala.set(l.unidade_id, set);
  }
  const nomeConta = new Map((tipos ?? []).map((t) => [t.codigo, t.nome]));
  const validos = (periodo ?? []).filter((l) => !FORA.includes(l.situacao));
  const devido = validos.reduce((s, l) => s + Number(l.valor), 0);
  const pago = validos.reduce((s, l) => s + Number(l.valor_pago), 0);
  const abertoPer = validos.reduce((s, l) => s + Math.max(0, Number(l.saldo)), 0);
  const vencidos = vencidos0 ?? [];
  const totalVencido = vencidos.reduce((s, l) => s + Number(l.saldo), 0);

  const agrupa = (chave: (l: (typeof validos)[number]) => string) => {
    const m = new Map<string, { devido: number; pago: number; aberto: number }>();
    for (const l of validos) {
      const k = chave(l);
      const g = m.get(k) ?? { devido: 0, pago: 0, aberto: 0 };
      g.devido += Number(l.valor); g.pago += Number(l.valor_pago); g.aberto += Math.max(0, Number(l.saldo));
      m.set(k, g);
    }
    return [...m.entries()];
  };
  const porConta = agrupa((l) => l.conta).sort((a, b) => b[1].devido - a[1].devido);
  const porSala = agrupa((l) => l.unidade_id ?? "")
    .map(([id, v]) => [(id && rotuloSala.get(id)) || "Imóvel", v, [...(locatariosSala.get(id) ?? [])].join(" / ") || "—"] as [string, typeof v, string])
    .sort((a, b) => a[0].localeCompare(b[0], "pt-BR", { numeric: true }));

  const mesAtual = new Date().getMonth() + 1;
  const proxReajustes = (contratos ?? []).filter((c) => {
    const mb = c.mes_base_reajuste ?? Number(c.inicio.slice(5, 7));
    const diff = (mb - mesAtual + 12) % 12;
    return diff <= 2;
  });

  const porSituacao = unidadesFiltro.reduce<Record<string, number>>((acc, u) => {
    const s = situacaoSala(u.situacao, contratosDaSala(u.contrato_unidade));
    acc[s] = (acc[s] ?? 0) + 1;
    return acc;
  }, {});

  const NOMES_SIT: Record<string, string> = { alugada: "Alugadas", vaga: "Vagas", uso_proprietario: "Uso do proprietário", temporada: "Temporada", reforma: "Em reforma" };
  const CORES_SIT: Record<string, string> = { alugada: "bg-emerald-500", vaga: "bg-rose-400", uso_proprietario: "bg-sky-500", temporada: "bg-amber-400", reforma: "bg-slate-400" };
  const totalSalas = unidadesFiltro.length || 1;

  const mm = (iso: string) => iso.slice(0, 7);
  const atalho = (d: string, a: string) => {
    const q = new URLSearchParams({ de: mm(d), ate: mm(a) });
    if (sala) q.set("sala", sala);
    if (conta) q.set("conta", conta);
    return `/?${q}`;
  };
  const anoAtual = `${new Date().getFullYear()}-01-01`;
  const ATALHOS = [
    { label: "Último mês", de: compAtual, ate: compAtual },
    { label: "Mês corrente", de: inicioMes(), ate: inicioMes() },
    { label: "3 meses", de: addMeses(compAtual, -2), ate: compAtual },
    { label: "12 meses", de: addMeses(compAtual, -11), ate: compAtual },
    { label: "Este ano", de: anoAtual, ate: inicioMes() },
  ];
  const filtrado = edif || sala || conta;
  const nomeSala = sala ? rotuloSala.get(sala) : undefined;

  return (
    <div>
      <Titulo acoes={<>
        <LinkBtn href="/lancamentos">Registrar pagamento</LinkBtn>
        <LinkBtn href="/cobrancas" sec>Cobrar</LinkBtn>
      </>}>Painel</Titulo>

      <form className="card mb-5 !p-4">
        <div className="flex flex-wrap items-end gap-3">
          <Campo label="De (competência)"><input className="input" type="month" name="de" defaultValue={mm(de)} /></Campo>
          <Campo label="Até"><input className="input" type="month" name="ate" defaultValue={mm(ate)} /></Campo>
          <Campo label="Sala/apt">
            <select className="input" name="sala" defaultValue={sala}>
              <option value="">Todas</option>
              {unidadesFiltro.map((u) => <option key={u.id} value={u.id}>{rotuloSala.get(u.id)}</option>)}
            </select>
          </Campo>
          <Campo label="Conta">
            <select className="input" name="conta" defaultValue={conta}>
              <option value="">Todas</option>
              {tipos?.map((t) => <option key={t.codigo} value={t.codigo}>{t.nome}</option>)}
            </select>
          </Campo>
          <button className="btn">Filtrar</button>
          {(filtrado || sp.de || sp.ate) && <Link href="/" className="link text-sm">Limpar</Link>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="mr-1 text-slate-500">Períodos rápidos:</span>
          {ATALHOS.map((a) => {
            const ativo = a.de === de && a.ate === ate;
            return (
              <Link key={a.label} href={atalho(a.de, a.ate)}
                className={`rounded-full px-2.5 py-1 font-medium ${ativo ? "bg-indigo-600 text-white" : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"}`}>
                {a.label}
              </Link>
            );
          })}
        </div>
      </form>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi cor="from-indigo-500 to-indigo-700" icone="lancamentos" label={`Devido · ${rotuloPeriodo}`} valor={moeda(devido)}
          rodape={filtrado ? [edif && !sala && nomeEdif.get(edif), nomeSala && `Sala/apt ${nomeSala}`, conta && nomeConta.get(conta)].filter(Boolean).join(" · ") : `${validos.length} lançamento(s)`} />
        <Kpi cor="from-emerald-500 to-emerald-700" icone="check" label={`Recebido · ${rotuloPeriodo}`} valor={moeda(pago)}
          rodape={devido > 0 ? `${Math.round((pago / devido) * 100)}% do devido` : undefined} />
        <Kpi cor="from-amber-500 to-amber-700" icone="relogio" label={`Em aberto · ${rotuloPeriodo}`} valor={moeda(abertoPer)}
          rodape="Saldo dos lançamentos do período" />
        <Kpi cor={totalVencido > 0 ? "from-rose-500 to-rose-700" : "from-slate-500 to-slate-700"} icone="alerta" label="Vencido em aberto (todo o histórico)" valor={moeda(totalVencido)}
          rodape={vencidos.length ? `${vencidos.length} lançamento(s)` : "Nada em atraso"} />
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-2">
        <Quebra titulo="Por conta" cor="bg-amber-500" cabecalho="Conta" linhas={porConta.map(([k, v]) => [nomeConta.get(k) ?? k, v])} />
        <Quebra titulo="Por sala/apt" cor="bg-violet-500" cabecalho="Sala/apt" extra="Locatário" linhas={porSala} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-rose-500" />Em atraso{filtrado ? " (com os filtros, exceto período)" : ""}</h2>
            <Link href="/cobrancas" className="link text-sm">Ir para cobranças →</Link>
          </div>
          {vencidos.length === 0 ? <p className="rounded-lg bg-emerald-50 px-3 py-6 text-center text-sm text-emerald-800">Tudo em dia. Nenhum lançamento vencido.</p> : (
            <table className="tbl">
              <thead><tr><th>Sala/apt</th><th>Locatário</th><th>Conta</th><th>Competência</th><th>Vencimento</th><th className="num">Saldo</th></tr></thead>
              <tbody>
                {vencidos.slice(0, 15).map((l) => (
                  <tr key={l.id}>
                    <td className="font-medium">{(l.unidade_id && rotuloSala.get(l.unidade_id)) || l.unidade_codigo}</td><td>{locatario(l)}</td><td>{l.conta}</td><td>{competencia(l.competencia)}</td>
                    <td className="text-rose-700">{data(l.vencimento)}</td><td className="num font-medium">{moeda(l.saldo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {vencidos.length > 15 && <p className="mt-2 text-xs text-slate-500">Mostrando 15 de {vencidos.length}. Veja todos em Lançamentos.</p>}
        </div>
        <div className="flex flex-col gap-5">
          <div className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />Reajustes em breve</h2>
              <Link href="/reajustes" className="link text-sm">Calcular →</Link>
            </div>
            {proxReajustes.length === 0 ? <p className="text-sm text-slate-500">Nenhum nos próximos 3 meses.</p> : (
              <ul className="space-y-1.5 text-sm">
                {proxReajustes.map((c) => (
                  <li key={c.id} className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5">
                    <Link className="link" href={`/contratos/${c.id}`}>{c.codigo ?? c.id.slice(0, 8)}</Link>
                    <span className="text-emerald-800">{nomeMesCurto(c.mes_base_reajuste ?? Number(c.inicio.slice(5, 7)))}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card">
            <h2 className="mb-3 flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-sky-500" />Salas/apts ({unidadesFiltro.length})</h2>
            <div className="mb-3 flex h-3 overflow-hidden rounded-full bg-slate-100">
              {Object.entries(porSituacao).map(([s, n]) => (
                <div key={s} className={CORES_SIT[s] ?? "bg-slate-300"} style={{ width: `${(n / totalSalas) * 100}%` }} title={`${NOMES_SIT[s] ?? s}: ${n}`} />
              ))}
            </div>
            <ul className="space-y-1 text-sm">
              {Object.entries(porSituacao).map(([s, n]) => (
                <li key={s} className="flex items-center justify-between">
                  <span className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-sm ${CORES_SIT[s] ?? "bg-slate-300"}`} />{NOMES_SIT[s] ?? s}</span>
                  <span className="font-medium tabular-nums">{n}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
function nomeMesCurto(m: number) {
  return MESES[(m - 1 + 12) % 12];
}

function Quebra({ titulo, cor, cabecalho, extra, linhas }: { titulo: string; cor: string; cabecalho: string; extra?: string; linhas: [string, { devido: number; pago: number; aberto: number }, string?][] }) {
  return (
    <div className="card">
      <h2 className="mb-3 flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${cor}`} />{titulo}</h2>
      {linhas.length === 0 ? <p className="text-sm text-slate-500">Nenhum lançamento no período.</p> : (
        <div className="max-h-80 overflow-y-auto">
          <table className="tbl">
            <thead><tr><th>{cabecalho}</th>{extra && <th>{extra}</th>}<th className="num">Devido</th><th className="num">Recebido</th><th className="num">Em aberto</th><th className="w-24">%</th></tr></thead>
            <tbody>
              {linhas.map(([nome, v, info]) => {
                const p = v.devido > 0 ? Math.min(100, Math.round((v.pago / v.devido) * 100)) : 100;
                return (
                  <tr key={nome}>
                    <td className="font-medium">{nome}</td>
                    {extra && <td className="max-w-[14rem] truncate text-slate-600" title={info}>{info}</td>}
                    <td className="num">{moeda(v.devido)}</td>
                    <td className="num">{moeda(v.pago)}</td>
                    <td className={`num ${v.aberto > 0 ? "text-rose-700" : ""}`}>{moeda(v.aberto)}</td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className={p >= 100 ? "h-full bg-emerald-500" : "h-full bg-amber-500"} style={{ width: `${p}%` }} /></div>
                        <span className="w-8 text-right text-xs tabular-nums text-slate-500">{p}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Kpi({ label, valor, cor, icone, rodape }: { label: string; valor: string; cor: string; icone: string; rodape?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${cor} p-5 text-white shadow-md`}>
      <div className="absolute -right-3 -top-3 opacity-20"><Icone nome={icone} className="h-20 w-20" /></div>
      <div className="text-xs font-medium uppercase tracking-wide text-white/80">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{valor}</div>
      {rodape && <div className="mt-1 text-xs text-white/80">{rodape}</div>}
    </div>
  );
}
