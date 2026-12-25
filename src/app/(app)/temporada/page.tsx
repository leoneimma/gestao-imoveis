import { sessao, podeLancar } from "@/lib/auth";
import { moeda, data } from "@/lib/format";
import { Titulo, Campo, Vazio, Aviso } from "@/components/ui";
import { salvarReserva } from "./acoes";
import { edificacaoAtual } from "@/lib/edificacao-atual";

export default async function Temporada({ searchParams }: { searchParams: Promise<{ ano?: string; erro?: string; ok?: string }> }) {
  const sp = await searchParams;
  const ano = Number(sp.ano ?? new Date().getFullYear()) || new Date().getFullYear();
  const { supabase, papel } = await sessao();
  const { data: imoveis } = await supabase.from("imovel").select("id, nome").order("nome");
  const edif = await edificacaoAtual(imoveis);
  const variasEdif = (imoveis ?? []).length > 1 && !edif;
  const nomeEdif = new Map((imoveis ?? []).map((i) => [i.id, i.nome]));
  let qU = supabase.from("unidade").select("id, codigo, imovel_id").eq("situacao", "temporada");
  if (edif) qU = qU.eq("imovel_id", edif);
  let qR = supabase.from("reserva_temporada").select("*, unidade:unidade_id!inner(codigo, imovel_id)").gte("checkin", `${ano}-01-01`).lte("checkin", `${ano}-12-31`).order("checkin", { ascending: false });
  if (edif) qR = qR.eq("unidade.imovel_id", edif);
  const [{ data: unidades }, { data: reservas }] = await Promise.all([qU, qR]);
  const rotulo = (u: { codigo: string; imovel_id: string }) => (variasEdif ? `${nomeEdif.get(u.imovel_id)} · ${u.codigo}` : u.codigo);
  const porMes = (reservas ?? []).reduce<Record<string, { bruto: number; liquido: number; noites: number }>>((a, r) => {
    const m = r.checkin.slice(0, 7);
    const noites = Math.round((new Date(r.checkout).getTime() - new Date(r.checkin).getTime()) / 86400000);
    a[m] ??= { bruto: 0, liquido: 0, noites: 0 };
    a[m].bruto += Number(r.valor_bruto); a[m].liquido += Number(r.valor_bruto) - Number(r.taxas); a[m].noites += noites;
    return a;
  }, {});
  return (
    <div>
      <Titulo>Temporada (aluguel por diária){edif ? ` · ${nomeEdif.get(edif)}` : ""}</Titulo>
      {sp.erro && <Aviso tipo="erro">{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}
      <p className="mb-3 text-sm text-slate-500">Receitas por reserva das salas/apts em situação “temporada”. Condomínio e IPTU dessas salas/apts ficam por conta do proprietário.</p>
      {podeLancar(papel) && (
        <form action={salvarReserva} className="card mb-4 grid grid-cols-2 gap-2 md:grid-cols-5">
          <Campo label="Sala/apt"><select className="input" name="unidade_id">{!unidades?.length && <option value="">Nenhuma sala/apt em temporada</option>}{unidades?.map((u) => <option key={u.id} value={u.id}>{rotulo(u)}</option>)}</select></Campo>
          <Campo label="Plataforma"><input className="input" name="plataforma" defaultValue="Airbnb" /></Campo>
          <Campo label="Hóspede"><input className="input" name="hospede" /></Campo>
          <Campo label="Check-in"><input className="input" type="date" name="checkin" required /></Campo>
          <Campo label="Check-out"><input className="input" type="date" name="checkout" required /></Campo>
          <Campo label="Valor bruto"><input className="input" name="valor_bruto" required /></Campo>
          <Campo label="Taxas da plataforma"><input className="input" name="taxas" /></Campo>
          <Campo label="Recebido em"><input className="input" type="date" name="data_recebimento" /></Campo>
          <Campo label="Observação"><input className="input" name="observacao" /></Campo>
          <div className="flex items-end"><button className="btn">Lançar reserva</button></div>
        </form>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card">
          <h2 className="mb-2 font-semibold">Resumo {ano}</h2>
          <table className="tbl"><thead><tr><th>Mês</th><th className="num">Noites</th><th className="num">Bruto</th><th className="num">Líquido</th></tr></thead>
            <tbody>{Object.entries(porMes).sort().map(([m, v]) => <tr key={m}><td>{m.slice(5)}/{m.slice(0, 4)}</td><td className="num">{v.noites}</td><td className="num">{moeda(v.bruto)}</td><td className="num">{moeda(v.liquido)}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="card md:col-span-2 overflow-x-auto">
          {!reservas?.length ? <Vazio>Nenhuma reserva em {ano}.</Vazio> : (
            <table className="tbl"><thead><tr><th>Sala/apt</th><th>Hóspede</th><th>Check-in</th><th>Check-out</th><th className="num">Bruto</th><th className="num">Taxas</th><th>Recebido</th></tr></thead>
              <tbody>{reservas.map((r) => <tr key={r.id}><td>{rotulo(r.unidade as { codigo: string; imovel_id: string })}</td><td>{r.hospede}</td><td>{data(r.checkin)}</td><td>{data(r.checkout)}</td><td className="num">{moeda(r.valor_bruto)}</td><td className="num">{moeda(r.taxas)}</td><td>{data(r.data_recebimento)}</td></tr>)}</tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
