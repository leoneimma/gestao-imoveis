import Link from "next/link";
import { sessao, podeLancar } from "@/lib/auth";
import { data, moeda, LABEL_STATUS_CONTRATO, nomesLocatarios } from "@/lib/format";
import { Titulo, LinkBtn, Badge, Vazio } from "@/components/ui";
import { RecolherTodas } from "@/components/RecolherTodas";
import { CORES_EDIFICACAO } from "@/lib/cores-edificacao";
import { edificacaoAtual } from "@/lib/edificacao-atual";

type Linha = {
  id: string; codigo: string | null; status: string; inicio: string; fim: string | null; dia_vencimento: number; indices: string[];
  contrato_unidade: { unidade: { codigo: string } }[];
  contrato_parte: { papel: string; pessoa: { nome: string } }[];
  contrato_valor: { conta: string; valor: number; vigencia_inicio: string; vigencia_fim: string | null }[];
  locador: { pessoa: { nome: string } }; beneficiario: { pessoa: { nome: string } };
  imovel: { id: string; nome: string } | null;
};

export default async function Contratos({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const { supabase, papel } = await sessao();
  let q = supabase.from("contrato").select(`id, codigo, status, inicio, fim, dia_vencimento, indices,
    contrato_unidade(unidade:unidade_id(codigo)), contrato_parte(papel, principal, pessoa:pessoa_id(nome)),
    contrato_valor(conta, valor, vigencia_inicio, vigencia_fim),
    locador:locador_id(pessoa:pessoa_id(nome)), beneficiario:beneficiario_id(pessoa:pessoa_id(nome)), imovel:imovel_id(id, nome)`).order("codigo");
  const edif = await edificacaoAtual();
  if (edif) q = q.eq("imovel_id", edif);
  if (status !== "todos") q = q.in("status", status ? [status] : ["ativo", "em_desocupacao", "minuta"]);
  const { data: contratos } = await q;
  const hoje = new Date().toISOString().slice(0, 10);
  const vigente = (c: Linha, conta: string) =>
    c.contrato_valor.filter((v) => v.conta === conta && v.vigencia_inicio <= hoje && (!v.vigencia_fim || v.vigencia_fim >= hoje))
      .sort((a, b) => b.vigencia_inicio.localeCompare(a.vigencia_inicio))[0]?.valor;

  const salasDe = (c: Linha) => c.contrato_unidade.map((u) => u.unidade.codigo).sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
  // Agrupa por imóvel; dentro dela, ordena pela primeira sala/apt.
  const grupos = new Map<string, { nome: string; lista: Linha[] }>();
  for (const c of (contratos ?? []) as unknown as Linha[]) {
    const k = c.imovel?.id ?? "";
    if (!grupos.has(k)) grupos.set(k, { nome: c.imovel?.nome ?? "Sem imóvel", lista: [] });
    grupos.get(k)!.lista.push(c);
  }
  const ordenados = [...grupos.entries()].sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt-BR", { numeric: true }));
  for (const [, g] of ordenados) g.lista.sort((a, b) => (salasDe(a)[0] ?? "").localeCompare(salasDe(b)[0] ?? "", "pt-BR", { numeric: true }));

  return (
    <div>
      <Titulo acoes={podeLancar(papel) && <LinkBtn href="/contratos/novo">Novo contrato</LinkBtn>}>Contratos</Titulo>
      <div className="mb-3 flex gap-3 text-sm">
        {[["", "Vigentes e minutas"], ["ativo", "Ativos"], ["encerrado", "Encerrados"], ["todos", "Todos"]].map(([k, l]) => (
          <Link key={k} className={`link ${status === k || (!status && !k) ? "font-semibold" : ""}`} href={k ? `/contratos?status=${k}` : "/contratos"}>{l}</Link>
        ))}
      </div>
      {!contratos?.length ? <div className="card"><Vazio>Nenhum contrato.</Vazio></div> : (
        <>
          {ordenados.length > 1 && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-slate-600">{contratos.length} contrato(s) em {ordenados.length} imóveis · clique no nome para abrir ou recolher</span>
              <RecolherTodas />
            </div>
          )}
          {ordenados.map(([k, g], idx) => {
            const cor = CORES_EDIFICACAO[idx % CORES_EDIFICACAO.length];
            const aluguel = g.lista.reduce((s, c) => s + (c.status === "ativo" ? Number(vigente(c, "ALUGUEL") ?? 0) : 0), 0);
            return (
              <details key={k} data-edificacao open className={`card group mb-5 overflow-hidden border-l-4 !p-0 ${cor.borda}`}>
                <summary className={`flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-5 py-3 ${cor.faixa} [&::-webkit-details-marker]:hidden`}>
                  <span className={`flex items-center gap-2 ${cor.texto}`}>
                    <span className="inline-block transition-transform group-open:rotate-90">▶</span>
                    <span className="text-lg font-semibold">{g.nome}</span>
                    <span className="text-sm opacity-75">· {g.lista.length} contrato(s)</span>
                  </span>
                  {aluguel > 0 && <span className="text-sm text-slate-600">Aluguéis ativos: <b>{moeda(aluguel)}</b>/mês</span>}
                </summary>
                <div className="overflow-x-auto px-2 pb-3">
                  <table className="tbl">
                    <thead><tr><th>Contrato</th><th>Salas/apts</th><th>Locatário</th><th>Locador / beneficiário</th><th>Vigência</th><th className="num">Aluguel</th><th className="num">Cond.</th><th className="num">IPTU</th><th>Reajuste</th><th>Status</th></tr></thead>
                    <tbody>
                      {g.lista.map((c) => (
                        <tr key={c.id}>
                          <td><Link className="link" href={`/contratos/${c.id}`}>{c.codigo ?? c.id.slice(0, 8)}</Link></td>
                          <td>{salasDe(c).join(", ")}</td>
                          <td>{nomesLocatarios(c.contrato_parte)}</td>
                          <td>{c.locador?.pessoa.nome}{c.beneficiario?.pessoa.nome !== c.locador?.pessoa.nome && <span className="text-slate-500"> → {c.beneficiario?.pessoa.nome}</span>}</td>
                          <td>{data(c.inicio)} a {c.fim ? data(c.fim) : "indeterminado"}</td>
                          <td className="num">{moeda(vigente(c, "ALUGUEL"))}</td>
                          <td className="num">{moeda(vigente(c, "CONDOMINIO"))}</td>
                          <td className="num">{moeda(vigente(c, "IPTU"))}</td>
                          <td>{c.indices.join(", ")}</td>
                          <td><Badge valor={c.status} label={LABEL_STATUS_CONTRATO[c.status]} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            );
          })}
        </>
      )}
    </div>
  );
}
