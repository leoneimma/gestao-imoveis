import { sessao, podeLancar } from "@/lib/auth";
import { competencia, addMeses, inicioMes } from "@/lib/format";
import { carregarSeries } from "@/lib/indices-db";
import { acumulado, janela } from "@/lib/reajuste";
import { Titulo, Campo } from "@/components/ui";
import { atualizarBCB, lancarIndiceManual, colarSerie } from "./acoes";

export default async function Indices() {
  const { supabase, papel } = await sessao();
  const ed = podeLancar(papel);
  const meses = Array.from({ length: 18 }, (_, i) => addMeses(inicioMes(), -i - 1));
  const series = await carregarSeries(supabase, meses[meses.length - 1]);
  const { data: indices } = await supabase.from("indice").select("*").order("codigo");
  const fmt = (v: number | undefined) => (v === undefined ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }));
  const ult12 = janela(inicioMes());

  return (
    <div>
      <Titulo acoes={ed && (
        <form action={atualizarBCB} className="flex items-end gap-2">
          <input className="input w-32" type="month" name="desde" defaultValue={addMeses(inicioMes(), -24).slice(0, 7)} />
          <button className="btn">Atualizar do Banco Central</button>
        </form>
      )}>Índices econômicos (% ao mês)</Titulo>
      <p className="mb-3 text-sm text-slate-500">Fonte: SGS do Banco Central, atualizado automaticamente todos os dias. O IVAR não está no Banco Central e é lançado à mão, com o valor mensal do <a className="underline" href="https://portal.fgv.br/noticias/ivar-alugueis-residenciais-2026" target="_blank" rel="noreferrer">portal da FGV</a>, que sai por volta do dia 7 do mês seguinte.</p>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Mês</th>{indices?.map((i) => <th key={i.codigo} className="num">{i.nome}</th>)}</tr></thead>
          <tbody>
            <tr className="total"><td>12 meses</td>{indices?.map((i) => { const a = acumulado(series[i.codigo] ?? {}, ult12); return <td key={i.codigo} className="num">{a.valor === null ? "incompleto" : `${fmt(a.valor)}%`}</td>; })}</tr>
            {meses.map((m) => (
              <tr key={m}><td>{competencia(m)}</td>{indices?.map((i) => <td key={i.codigo} className="num">{fmt(series[i.codigo]?.[m])}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {ed && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <form action={lancarIndiceManual} className="card grid grid-cols-2 gap-2">
            <h2 className="col-span-2 font-semibold">Lançar um mês</h2>
            <Campo label="Índice"><select className="input" name="indice">{indices?.map((i) => <option key={i.codigo} value={i.codigo}>{i.nome}</option>)}</select></Campo>
            <Campo label="Mês"><input className="input" type="month" name="competencia" required /></Campo>
            <Campo label="Variação %"><input className="input" name="variacao" required /></Campo>
            <Campo label="Fonte"><input className="input" name="fonte" placeholder="FGV / portal IBRE" /></Campo>
            <div><button className="btn-sec">Salvar</button></div>
          </form>
          <form action={colarSerie} className="card flex flex-col gap-2">
            <h2 className="font-semibold">Colar série</h2>
            <select className="input" name="indice">{indices?.map((i) => <option key={i.codigo} value={i.codigo}>{i.nome}</option>)}</select>
            <textarea className="input font-mono" rows={5} name="dados" placeholder={"01/2026;0,45\n02/2026;0,61"} />
            <div><button className="btn-sec">Importar</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
