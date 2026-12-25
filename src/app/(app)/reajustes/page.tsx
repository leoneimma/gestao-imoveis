import Link from "next/link";
import { sessao, podeLancar } from "@/lib/auth";
import { moeda, competencia, pct, data, addMeses, inicioMes } from "@/lib/format";
import { reajustesPendentes } from "@/lib/reajustes-pendentes";
import { Titulo, Vazio, Aviso } from "@/components/ui";
import { registrarReajuste } from "./acoes";
import { edificacaoAtual } from "@/lib/edificacao-atual";

export default async function Reajustes() {
  const { supabase, papel } = await sessao();
  const ed = podeLancar(papel);
  const ate = addMeses(inicioMes(), 2);
  const edif = await edificacaoAtual();
  const contratos = (await reajustesPendentes(supabase, ate, edif || undefined)).filter((c) => c.pendentes.length);
  const proximoMes = addMeses(inicioMes(), 1);

  return (
    <div>
      <Titulo>Reajustes pendentes</Titulo>
      <Aviso>
        Cálculo pelo acumulado dos 12 meses anteriores ao mês da data-base, pelo maior índice do contrato (ou média), sem redução por deflação.
        Quando há mais de um reajuste em atraso, eles aparecem em cadeia: cada um parte do valor do anterior. Você pode aplicar todos, só o último,
        ou dispensar. Diferenças retroativas prescrevem em 3 anos.
      </Aviso>
      {contratos.length === 0 && <div className="card"><Vazio>Nenhum reajuste pendente até {competencia(ate)}.</Vazio></div>}
      {contratos.map((c) => (
        <div key={c.id} className="card mb-4">
          <div className="mb-2 flex flex-wrap items-baseline gap-3">
            <Link className="link font-semibold" href={`/contratos/${c.id}`}>{c.codigo ?? c.id.slice(0, 8)}</Link>
            <span className="text-sm">{c.edificacao && <span className="badge mr-2 bg-indigo-50 text-indigo-800">{c.edificacao}</span>}Salas/apts {c.salas} · {c.locatario}</span>
            <span className="text-sm text-slate-500">Início {data(c.inicio)} · {c.indices.join(", ")} ({c.criterio}) · aluguel atual {moeda(c.valorAtual)}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Data-base</th><th>Janela</th>{c.indices.map((i) => <th key={i} className="num">{i}</th>)}<th className="num">Aplicado</th><th className="num">De</th><th className="num">Para</th><th className="num">Diferença/mês</th>{ed && <th>Ação</th>}</tr></thead>
              <tbody>
                {c.pendentes.map((p) => {
                  const incompleto = Object.keys(p.faltando).length > 0;
                  return (
                    <tr key={p.dataBase}>
                      <td>{competencia(p.dataBase)}</td>
                      <td className="text-xs">{competencia(p.janelaInicio)} a {competencia(p.janelaFim)}</td>
                      {c.indices.map((i) => (
                        <td key={i} className={`num ${p.indiceAplicado === i ? "font-semibold" : ""}`} title={p.faltando[i] ? `Faltam: ${p.faltando[i].map(competencia).join(", ")}` : ""}>
                          {p.apuracao[i] === null ? <span className="text-amber-700">faltam {p.faltando[i]?.length} meses</span> : pct(p.apuracao[i], 2)}
                        </td>
                      ))}
                      <td className="num font-semibold">{pct(p.percentual, 4)}</td>
                      <td className="num">{moeda(p.valorAnterior)}</td>
                      <td className="num font-semibold">{moeda(p.valorNovo)}</td>
                      <td className="num">{moeda(p.valorNovo - p.valorAnterior)}</td>
                      {ed && (
                        <td>
                          <form action={registrarReajuste} className="flex flex-wrap items-center gap-1">
                            <input type="hidden" name="contrato_id" value={c.id} />
                            <input type="hidden" name="data_base" value={p.dataBase} />
                            <input type="hidden" name="janela_inicio" value={p.janelaInicio} />
                            <input type="hidden" name="janela_fim" value={p.janelaFim} />
                            <input type="hidden" name="apuracao" value={JSON.stringify(p.apuracao)} />
                            <input type="hidden" name="indice_aplicado" value={p.indiceAplicado ?? ""} />
                            <input type="hidden" name="percentual" value={p.percentual} />
                            <input type="hidden" name="valor_anterior" value={p.valorAnterior} />
                            <input type="hidden" name="valor_novo" value={p.valorNovo} />
                            <input className="input w-36 py-0.5 text-xs" type="date" name="aplicar_em" defaultValue={p.dataBase < proximoMes ? proximoMes : p.dataBase} title="Aplicar a partir de" />
                            <button name="acao" value="aplicado" className="btn px-2 py-0.5 text-xs" disabled={incompleto}>Aplicar</button>
                            <button name="acao" value="comunicado" className="btn-sec px-2 py-0.5 text-xs" disabled={incompleto}>Comunicado</button>
                            <button name="acao" value="dispensado" className="btn-sec px-2 py-0.5 text-xs">Dispensar</button>
                          </form>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
