import { sessao, podeLancar } from "@/lib/auth";
import { moeda, data, pct, nomesLocatarios, paraCampo } from "@/lib/format";
import { Titulo, Campo, Vazio, Aviso } from "@/components/ui";
import { edificacaoAtual } from "@/lib/edificacao-atual";
import { salvarCarnes, recalcularRateio, registrarPagamentoCarne, registrarAcerto, excluirAcerto } from "./acoes";

const ANO_INICIAL = 2027;

type Rateio = {
  unidade_id: string; area_m2: number; percentual: number; valor_anual: number; valor_mensal: number;
  grupo: "alugada" | "uso_proprietario" | "proprietarios"; ano_referencia: number; estimado: boolean; calculado_em: string;
  unidade: { codigo: string; situacao: string } | null;
  contrato: { codigo: string; contrato_parte: { papel: string; principal: boolean; pessoa: { nome: string } | null }[] } | null;
  responsavel: { pessoa: { nome: string } | null } | null;
};
type Acerto = { proprietario_id: string; nome: string; percentual: number; pago: number; recebido: number; uso_proprio: number; cabe: number; quitado: number; saldo: number };

const LABEL_GRUPO: Record<Rateio["grupo"], string> = {
  alugada: "Alugada",
  uso_proprietario: "Uso do proprietário",
  proprietarios: "Vaga ou temporada",
};

export default async function Iptu({ searchParams }: { searchParams: Promise<{ imovel?: string; ano?: string }> }) {
  const sp = await searchParams;
  const { supabase, papel } = await sessao();
  const ed = podeLancar(papel);
  const admin = papel === "admin";

  const { data: todos } = await supabase.from("imovel").select("id, nome, unidade(id)").order("nome");
  const imoveis = todos?.filter((i) => i.unidade.length); // sem salas/apts não há rateio
  // O IPTU é sempre de um imóvel: a do menu; com "Todas", a escolhida aqui (ou a primeira).
  const global = await edificacaoAtual(todos);
  const imovelId = global || (imoveis?.some((i) => i.id === sp.imovel) ? sp.imovel : imoveis?.[0]?.id);
  if (!imovelId) return <div><Titulo>IPTU e rateio</Titulo><div className="card"><Vazio>Nenhum imóvel cadastrado.</Vazio></div></div>;

  const hoje = new Date();
  const { data: ultimo } = await supabase.from("rateio_iptu").select("ano").eq("imovel_id", imovelId).order("ano", { ascending: false }).limit(1);
  const anoPadrao = Math.max(ANO_INICIAL, ultimo?.[0]?.ano ?? (hoje.getMonth() === 11 ? hoje.getFullYear() + 1 : hoje.getFullYear()));
  const ano = Math.max(ANO_INICIAL, Number(sp.ano ?? anoPadrao) || anoPadrao);

  const [{ data: mats }, { data: unidades }, { data: rateioRaw }, { data: acertoRaw }, { data: carnesPagos }, { data: quitacoes }, { data: props }] = await Promise.all([
    supabase.from("matricula_iptu").select("id, inscricao, area_m2, iptu_anual(ano, valor_anual)").eq("imovel_id", imovelId).order("inscricao"),
    supabase.from("unidade").select("id, area_total_m2, area_privativa_m2").eq("imovel_id", imovelId),
    supabase.from("rateio_iptu").select(`unidade_id, area_m2, percentual, valor_anual, valor_mensal, grupo, ano_referencia, estimado, calculado_em,
      unidade:unidade_id(codigo, situacao),
      contrato:contrato_id(codigo, contrato_parte(papel, principal, pessoa:pessoa_id(nome))),
      responsavel:responsavel_id(pessoa:pessoa_id(nome))`).eq("imovel_id", imovelId).eq("ano", ano),
    supabase.rpc("acerto_iptu", { p_imovel: imovelId, p_ano: ano }),
    supabase.from("despesa").select("id, data, valor, historico, pagador:pagador_id(pessoa:pessoa_id(nome))").eq("imovel_id", imovelId).eq("classe", "IPTU")
      .gte("competencia", `${ano}-01-01`).lte("competencia", `${ano}-12-31`).order("data"),
    supabase.from("acerto_proprietario").select("id, data, valor, observacao, de:de_proprietario_id(pessoa:pessoa_id(nome)), para:para_proprietario_id(pessoa:pessoa_id(nome))")
      .eq("imovel_id", imovelId).eq("ano", ano).eq("conta", "IPTU").order("data"),
    supabase.from("imovel_proprietario").select("proprietario:proprietario_id(id, pessoa:pessoa_id(nome))").eq("imovel_id", imovelId),
  ]);

  const rateio = ((rateioRaw ?? []) as unknown as Rateio[]).sort((a, b) =>
    (a.unidade?.codigo ?? "").localeCompare(b.unidade?.codigo ?? "", "pt-BR", { numeric: true }));
  const acerto = (acertoRaw ?? []) as Acerto[];
  const proprietarios = (props ?? []).map((p) => p.proprietario as unknown as { id: string; pessoa: { nome: string } });

  type Mat = { id: string; inscricao: string; area_m2: number | null; iptu_anual: { ano: number; valor_anual: number }[] };
  const matriculas = (mats ?? []) as Mat[];
  const areaCarnes = matriculas.reduce((s, m) => s + Number(m.area_m2 ?? 0), 0);
  const areaSalas = (unidades ?? []).reduce((s, u) => s + Number(u.area_total_m2 ?? u.area_privativa_m2 ?? 0), 0);
  const areaComum = Math.max(0, areaCarnes - areaSalas);
  const valorDoAno = (m: Mat, a: number) => m.iptu_anual.find((x) => x.ano === a)?.valor_anual;
  const temCarneDoAno = matriculas.some((m) => valorDoAno(m, ano) !== undefined);
  const anoRef = rateio[0]?.ano_referencia ?? Math.max(0, ...matriculas.flatMap((m) => m.iptu_anual.map((x) => x.ano)).filter((a) => a <= ano));
  const totalAno = rateio.reduce((s, r) => s + Number(r.valor_anual), 0);
  const estimado = rateio[0]?.estimado ?? !temCarneDoAno;

  const porGrupo = rateio.reduce<Record<string, { area: number; anual: number }>>((a, r) => {
    a[r.grupo] ??= { area: 0, anual: 0 };
    a[r.grupo].area += Number(r.area_m2); a[r.grupo].anual += Number(r.valor_anual);
    return a;
  }, {});

  const quemArca = (r: Rateio) => {
    if (r.grupo === "alugada") {
      return `${nomesLocatarios(r.contrato?.contrato_parte) || "Locatário"} (contrato ${r.contrato?.codigo ?? ""})`;
    }
    if (r.grupo === "uso_proprietario") return r.responsavel?.pessoa?.nome ?? "Proprietário que usa";
    return "Proprietários, pelo percentual";
  };

  const devedor = acerto.find((a) => Number(a.saldo) < -0.004);
  const credor = acerto.find((a) => Number(a.saldo) > 0.004);

  return (
    <div>
      <Titulo>IPTU e rateio</Titulo>

      <form className="mb-4 flex flex-wrap items-end gap-2">
        {(imoveis?.length ?? 0) > 1 && !global && (
          <Campo label="Imóvel"><select className="input" name="imovel" defaultValue={imovelId}>{imoveis?.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}</select></Campo>
        )}
        {((imoveis?.length ?? 0) <= 1 || global) && <input type="hidden" name="imovel" value={imovelId} />}
        <Campo label="Ano"><input className="input w-24" name="ano" type="number" min={ANO_INICIAL} defaultValue={ano} /></Campo>
        <button className="btn-sec">Ver</button>
      </form>

      {!rateio.length ? (
        <Aviso>O rateio de {ano} ainda não foi feito.{ed && " Use o botão Calcular rateio abaixo."}</Aviso>
      ) : estimado ? (
        <Aviso>O carnê de {ano} ainda não foi lançado. Os valores abaixo são uma estimativa com o IPTU de {anoRef}. Quando o carnê sair, lance os valores em <b>Carnês de {ano}</b> e o sistema atualiza o rateio e os lançamentos dos inquilinos.</Aviso>
      ) : (
        <Aviso tipo="ok">Rateio feito com os carnês de {ano}.</Aviso>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card"><div className="text-xs text-slate-500">IPTU {ano}{estimado ? ` (estimado com ${anoRef})` : ""}</div><div className="text-xl font-semibold">{moeda(totalAno)}</div><div className="text-xs text-slate-500">{moeda(totalAno / 12)} por mês</div></div>
        <div className="card"><div className="text-xs text-slate-500">Área dos carnês</div><div className="text-xl font-semibold">{areaCarnes.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} m²</div></div>
        <div className="card"><div className="text-xs text-slate-500">Soma das salas/apts</div><div className="text-xl font-semibold">{areaSalas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} m²</div></div>
        <div className="card"><div className="text-xs text-slate-500">Área comum</div><div className="text-xl font-semibold">{areaComum.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} m²</div><div className="text-xs text-slate-500">distribuída pela área de cada sala/apt</div></div>
      </div>

      <details className="card mb-4" open={!temCarneDoAno && admin}>
        <summary className="cursor-pointer font-medium">Carnês de {ano}</summary>
        <table className="tbl mt-3">
          <thead><tr><th>Inscrição</th><th className="num">Área</th><th className="num">IPTU {anoRef && anoRef !== ano ? anoRef : ano - 1}</th><th className="num">IPTU {ano}</th></tr></thead>
          <tbody>
            {matriculas.map((m) => (
              <tr key={m.id}>
                <td>{m.inscricao}</td>
                <td className="num">{m.area_m2 ? `${Number(m.area_m2).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} m²` : ""}</td>
                <td className="num">{moeda(valorDoAno(m, anoRef && anoRef !== ano ? anoRef : ano - 1))}</td>
                <td className="num">{valorDoAno(m, ano) !== undefined ? moeda(valorDoAno(m, ano)) : <span className="text-slate-400">não lançado</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {admin && (
          <form action={salvarCarnes} className="mt-3 flex flex-wrap items-end gap-2">
            <input type="hidden" name="imovel_id" value={imovelId} />
            <input type="hidden" name="ano" value={ano} />
            {matriculas.map((m) => (
              <Campo key={m.id} label={`${m.inscricao} (R$)`}><input className="input w-32" name={`valor_${m.id}`} defaultValue={paraCampo(valorDoAno(m, ano))} inputMode="decimal" /></Campo>
            ))}
            <button className="btn">Salvar carnês e atualizar o rateio</button>
          </form>
        )}
        <p className="mt-2 text-xs text-slate-500">Ao salvar, o sistema refaz o rateio de {ano} e atualiza o IPTU dos contratos e dos lançamentos ainda não pagos. Meses já pagos com o valor antigo geram um lançamento de diferença.</p>
      </details>

      <div className="card mb-4 overflow-x-auto">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Rateio por sala/apt</h2>
          {ed && (
            <form action={recalcularRateio}>
              <input type="hidden" name="imovel_id" value={imovelId} />
              <input type="hidden" name="ano" value={ano} />
              <button className="btn-sec">{rateio.length ? "Recalcular rateio" : "Calcular rateio"}</button>
            </form>
          )}
        </div>
        {!rateio.length ? <Vazio>Sem rateio para {ano}.</Vazio> : (
          <table className="tbl">
            <thead><tr><th>Sala/apt</th><th>Grupo</th><th className="num">Área da sala/apt</th><th className="num">Área comum proporcional</th><th className="num">% do IPTU</th><th className="num">IPTU no ano</th><th className="num">Por mês</th><th>Quem arca</th></tr></thead>
            <tbody>
              {rateio.map((r) => (
                <tr key={r.unidade_id}>
                  <td>{r.unidade?.codigo}</td>
                  <td>{LABEL_GRUPO[r.grupo]}</td>
                  <td className="num">{Number(r.area_m2).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                  <td className="num">{(areaComum * Number(r.percentual)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="num">{pct(Number(r.percentual) * 100)}</td>
                  <td className="num">{moeda(r.valor_anual)}</td>
                  <td className="num">{moeda(r.valor_mensal)}</td>
                  <td className="text-xs">{quemArca(r)}</td>
                </tr>
              ))}
              <tr className="total">
                <td>Total</td><td></td>
                <td className="num">{areaSalas.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                <td className="num">{areaComum.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                <td className="num">100%</td>
                <td className="num">{moeda(totalAno)}</td>
                <td className="num">{moeda(totalAno / 12)}</td><td></td>
              </tr>
            </tbody>
          </table>
        )}
        {rateio.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            {(Object.keys(LABEL_GRUPO) as Rateio["grupo"][]).filter((g) => porGrupo[g]).map((g) => (
              <span key={g} className="card px-3 py-2">{LABEL_GRUPO[g]}: <strong>{moeda(porGrupo[g].anual)}</strong> no ano</span>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-slate-500">Salas/apts alugadas: a parte vai para o contrato, em 12 parcelas. Uso do proprietário: fica com quem usa. Vagas e temporada: divididas entre os proprietários pelo percentual de cada um. Quando uma sala/apt muda de situação, use Recalcular rateio.</p>
      </div>

      <div className="card mb-4 overflow-x-auto">
        <h2 className="mb-1 font-semibold">Acerto entre proprietários · IPTU {ano}</h2>
        <p className="mb-3 text-sm text-slate-600">O saldo do IPTU é acertado uma vez por ano, no início do ano seguinte.</p>
        {!acerto.length ? <Vazio>Cadastre os proprietários do imóvel para ver o acerto.</Vazio> : (
          <table className="tbl">
            <thead><tr><th>Proprietário</th><th className="num">%</th><th className="num">Pagou do carnê</th><th className="num">Recebeu dos inquilinos</th><th className="num">Salas/apts de uso próprio</th><th className="num">Cabe a ele</th><th className="num">Quitações</th><th className="num">Saldo</th></tr></thead>
            <tbody>
              {acerto.map((a) => (
                <tr key={a.proprietario_id}>
                  <td>{a.nome}</td>
                  <td className="num">{pct(a.percentual, 0)}</td>
                  <td className="num">{moeda(a.pago)}</td>
                  <td className="num">{moeda(a.recebido)}</td>
                  <td className="num">{moeda(a.uso_proprio)}</td>
                  <td className="num">{moeda(a.cabe)}</td>
                  <td className="num">{moeda(a.quitado)}</td>
                  <td className={`num font-semibold ${Number(a.saldo) < -0.004 ? "text-red-700" : Number(a.saldo) > 0.004 ? "text-green-700" : ""}`}>
                    {Number(a.saldo) < -0.004 ? `deve ${moeda(-a.saldo)}` : Number(a.saldo) > 0.004 ? `recebe ${moeda(a.saldo)}` : "quitado"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-xs text-slate-500">
          Cabe a cada um: as salas de uso próprio mais o seu percentual do restante (salas vagas, temporada e o que os inquilinos ainda não pagaram).
          O que os inquilinos pagam volta para os proprietários na proporção do que cada um pagou do carnê.
          {!carnesPagos?.length && " Enquanto não houver pagamento do carnê registrado, a conta usa o valor do rateio dividido pelo percentual."}
        </p>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-semibold">Pagamentos do carnê de {ano}</h3>
            {!carnesPagos?.length ? <p className="text-sm text-slate-500">Nenhum pagamento registrado.</p> : (
              <ul className="space-y-1 text-sm">
                {carnesPagos.map((d) => (
                  <li key={d.id}>{data(d.data)} · {(d.pagador as unknown as { pessoa: { nome: string } } | null)?.pessoa.nome ?? "sem pagador"} · <strong>{moeda(d.valor)}</strong> · {d.historico}</li>
                ))}
              </ul>
            )}
            {ed && (
              <form action={registrarPagamentoCarne} className="mt-2 flex flex-wrap items-end gap-2">
                <input type="hidden" name="imovel_id" value={imovelId} />
                <input type="hidden" name="ano" value={ano} />
                <Campo label="Quem pagou"><select className="input" name="pagador_id" required>{proprietarios.map((p) => <option key={p.id} value={p.id}>{p.pessoa.nome}</option>)}</select></Campo>
                <Campo label="Data"><input className="input" type="date" name="data" required /></Campo>
                <Campo label="Valor"><input className="input w-28" name="valor" required inputMode="decimal" /></Campo>
                <Campo label="Histórico"><input className="input" name="historico" placeholder={`IPTU ${ano}`} /></Campo>
                <button className="btn">Registrar</button>
              </form>
            )}
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Quitações do saldo</h3>
            {!quitacoes?.length ? <p className="text-sm text-slate-500">Nenhuma quitação registrada.</p> : (
              <ul className="space-y-1 text-sm">
                {quitacoes.map((q) => (
                  <li key={q.id} className="flex flex-wrap items-center gap-2">
                    <span>{data(q.data)} · {(q.de as unknown as { pessoa: { nome: string } }).pessoa.nome} pagou {moeda(q.valor)} a {(q.para as unknown as { pessoa: { nome: string } }).pessoa.nome}{q.observacao ? ` · ${q.observacao}` : ""}</span>
                    {ed && <form action={excluirAcerto}><input type="hidden" name="id" value={q.id} /><button className="text-xs text-red-600">excluir</button></form>}
                  </li>
                ))}
              </ul>
            )}
            {ed && proprietarios.length > 1 && (
              <form action={registrarAcerto} className="mt-2 flex flex-wrap items-end gap-2">
                <input type="hidden" name="imovel_id" value={imovelId} />
                <input type="hidden" name="ano" value={ano} />
                <Campo label="Quem pagou"><select className="input" name="de" defaultValue={devedor?.proprietario_id}>{proprietarios.map((p) => <option key={p.id} value={p.id}>{p.pessoa.nome}</option>)}</select></Campo>
                <Campo label="Para"><select className="input" name="para" defaultValue={credor?.proprietario_id}>{proprietarios.map((p) => <option key={p.id} value={p.id}>{p.pessoa.nome}</option>)}</select></Campo>
                <Campo label="Valor"><input className="input w-28" name="valor" required inputMode="decimal" defaultValue={devedor ? (-Number(devedor.saldo)).toFixed(2).replace(".", ",") : ""} /></Campo>
                <Campo label="Data"><input className="input" type="date" name="data" required /></Campo>
                <Campo label="Observação"><input className="input" name="observacao" /></Campo>
                <button className="btn">Registrar</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
