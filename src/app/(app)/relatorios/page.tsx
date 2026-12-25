import { sessao } from "@/lib/auth";
import { moeda } from "@/lib/format";
import { Titulo, Campo } from "@/components/ui";
import { edificacaoAtual } from "@/lib/edificacao-atual";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

type Aloc = { valor: number; pagamento: { data: string }; lancamento: { conta: string; unidade: { imovel_id: string } | null; beneficiario: { pessoa: { nome: string } } | null } };

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const ano = Number((await searchParams).ano ?? new Date().getFullYear());
  const { supabase } = await sessao();
  const ini = `${ano}-01-01`, fim = `${ano}-12-31`;
  const { data: imoveis } = await supabase.from("imovel").select("id, nome").order("nome");
  const edif = await edificacaoAtual(imoveis);
  const nomeEdif = new Map((imoveis ?? []).map((i) => [i.id, i.nome]));
  const { data: salasEdif } = edif ? await supabase.from("unidade").select("id").eq("imovel_id", edif) : { data: null };

  let qAloc = supabase.from("pagamento_alocacao").select("valor, pagamento:pagamento_id!inner(data), lancamento:lancamento_id!inner(conta, unidade:unidade_id(imovel_id), beneficiario:beneficiario_id(pessoa:pessoa_id(nome)))")
    .gte("pagamento.data", ini).lte("pagamento.data", fim).limit(10000);
  let qTaxa = supabase.from("despesa").select("valor, data, pagador:pagador_id(pessoa:pessoa_id(nome))").eq("classe", "TAXA_ADM").gte("data", ini).lte("data", fim);
  let qRes = supabase.from("reserva_temporada").select("valor_bruto, taxas, checkin, data_recebimento, unidade:unidade_id!inner(imovel_id, usuario_proprietario:usuario_proprietario_id(pessoa:pessoa_id(nome)))")
    .gte("checkin", ini).lte("checkin", fim);
  let qAbe = supabase.from("vw_lancamento_saldo").select("contrato_codigo, unidade_codigo, saldo").in("situacao", ["aberto", "parcial"]).lt("vencimento", new Date().toISOString().slice(0, 10));
  if (edif) {
    const ids = (salasEdif ?? []).map((u) => u.id);
    qAloc = qAloc.in("lancamento.unidade_id", ids);
    qTaxa = qTaxa.eq("imovel_id", edif);
    qRes = qRes.eq("unidade.imovel_id", edif);
    qAbe = qAbe.in("unidade_id", ids);
  }
  const [{ data: alocs }, { data: taxas }, { data: reservas }, { data: abertos }] = await Promise.all([qAloc, qTaxa, qRes, qAbe]);

  // Rendimentos de aluguel recebidos, por beneficiário e mês do recebimento (base para o carnê-leão)
  const rend: Record<string, { aluguel: number[]; taxa: number[]; temporada: number[] }> = {};
  const linha = (n: string) => (rend[n] ??= { aluguel: Array(12).fill(0), taxa: Array(12).fill(0), temporada: Array(12).fill(0) });
  const porEdif = new Map<string, number>();
  for (const a of (alocs ?? []) as unknown as Aloc[]) {
    if (a.lancamento.conta !== "ALUGUEL") continue;
    const e = a.lancamento.unidade?.imovel_id ?? "";
    porEdif.set(e, (porEdif.get(e) ?? 0) + Number(a.valor));
    const n = a.lancamento.beneficiario?.pessoa.nome ?? "Sem beneficiário";
    linha(n).aluguel[Number(a.pagamento.data.slice(5, 7)) - 1] += Number(a.valor);
  }
  for (const t of taxas ?? []) {
    const n = (t.pagador as unknown as { pessoa: { nome: string } } | null)?.pessoa.nome ?? "Sem beneficiário";
    linha(n).taxa[Number(t.data.slice(5, 7)) - 1] += Number(t.valor);
  }
  for (const r of reservas ?? []) {
    const n = (r.unidade as unknown as { usuario_proprietario: { pessoa: { nome: string } } | null }).usuario_proprietario?.pessoa.nome ?? "Sem proprietário";
    const d = r.data_recebimento ?? r.checkin;
    linha(n).temporada[Number(d.slice(5, 7)) - 1] += Number(r.valor_bruto) - Number(r.taxas);
  }

  const inad = (abertos ?? []).reduce<Record<string, number>>((a, l) => { const k = `${l.contrato_codigo ?? "—"} (sala ${l.unidade_codigo})`; a[k] = (a[k] ?? 0) + Number(l.saldo); return a; }, {});
  const soma = (v: number[]) => v.reduce((s, x) => s + x, 0);

  return (
    <div>
      <Titulo>Relatórios{edif ? ` · ${nomeEdif.get(edif)}` : ""}</Titulo>
      <form className="mb-4 flex flex-wrap items-end gap-2"><Campo label="Ano"><input className="input w-24" name="ano" defaultValue={ano} /></Campo><button className="btn-sec">Ver</button>
        <span className="pb-2 text-xs text-slate-500">{edif ? "Só este imóvel. Para o carnê-leão completo, escolha “Todos os imóveis” no menu lateral." : "Todos os imóveis somados."}</span></form>
      {!edif && porEdif.size > 1 && (
        <div className="mb-4 flex flex-wrap gap-3 text-sm">
          {[...porEdif.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => <span key={k} className="card px-3 py-2">Aluguel recebido em {ano} · {nomeEdif.get(k) ?? "Sem sala"}: <strong>{moeda(v)}</strong></span>)}
        </div>
      )}
      <div className="card mb-4 overflow-x-auto">
        <h2 className="mb-1 font-semibold">Rendimentos de aluguel por beneficiário (mês do recebimento)</h2>
        <p className="mb-2 text-xs text-slate-500">Base para o carnê-leão: aluguel recebido menos a taxa de administração da imobiliária. Condomínio e IPTU repassados não são rendimento.</p>
        <table className="tbl">
          <thead><tr><th>Beneficiário</th><th></th>{MESES.map((m) => <th key={m} className="num">{m}</th>)}<th className="num">Ano</th></tr></thead>
          <tbody>
            {Object.entries(rend).map(([nome, r]) => (
              [["Aluguel recebido", r.aluguel], ["(-) Taxa de administração", r.taxa], ["Temporada (líquido)", r.temporada], ["Tributável", r.aluguel.map((v, i) => v - r.taxa[i] + r.temporada[i])]].map(([rotulo, vals], j) => (
                <tr key={`${nome}-${j}`} className={j === 3 ? "total" : ""}>
                  <td>{j === 0 ? nome : ""}</td><td className="text-xs text-slate-500">{rotulo as string}</td>
                  {(vals as number[]).map((v, i) => <td key={i} className="num">{v ? moeda(v) : ""}</td>)}
                  <td className="num">{moeda(soma(vals as number[]))}</td>
                </tr>
              ))
            ))}
          </tbody>
        </table>
      </div>
      <div className="card max-w-xl">
        <h2 className="mb-2 font-semibold">Em atraso por contrato</h2>
        <table className="tbl"><tbody>{Object.entries(inad).sort((a, b) => b[1] - a[1]).map(([k, v]) => <tr key={k}><td>{k}</td><td className="num">{moeda(v)}</td></tr>)}</tbody></table>
      </div>
    </div>
  );
}
