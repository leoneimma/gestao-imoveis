import Link from "next/link";
import { sessao, podeLancar } from "@/lib/auth";
import { moeda, competencia, data, nomesLocatarios } from "@/lib/format";
import { montarCobranca } from "@/lib/mensagem";
import { emailAutomatico, whatsappAutomatico } from "@/lib/envio";
import { Titulo, Vazio, Aviso } from "@/components/ui";
import { BotoesEnvio } from "./BotoesEnvio";
import { edificacaoAtual } from "@/lib/edificacao-atual";
import { CORES_EDIFICACAO } from "@/lib/cores-edificacao";

type Parte = { papel: string; principal: boolean; pessoa: { nome: string; nome_curto: string | null; whatsapp: string | null; email: string | null } };

export default async function Cobrancas({ searchParams }: { searchParams: Promise<{ ate?: string; para?: string }> }) {
  const { ate, para } = await searchParams;
  const todos = para === "todos";
  const { supabase, papel } = await sessao();
  const limite = ate ?? new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);
  const edif = await edificacaoAtual();

  const [{ data: lancs }, { data: modelos }, { data: tipos }, { data: cfg }, { data: historico }] = await Promise.all([
    supabase.from("vw_lancamento_saldo").select("id, contrato_id, unidade_codigo, conta, competencia, vencimento, saldo, situacao")
      .in("situacao", ["aberto", "parcial"]).not("contrato_id", "is", null).lte("vencimento", limite).order("competencia"),
    supabase.from("modelo_mensagem").select("canal, assunto, corpo").eq("nome", "Cobrança mensal"),
    supabase.from("tipo_conta").select("codigo, nome"),
    supabase.from("configuracao").select("valor").eq("chave", "cobranca").maybeSingle(),
    supabase.from("cobranca_envio").select("contrato_id, canal, status, criado_em").order("criado_em", { ascending: false }).limit(200),
  ]);
  const contratoIds = [...new Set((lancs ?? []).map((l) => l.contrato_id as string))];
  const { data: contratos } = contratoIds.length
    ? await supabase.from("contrato").select(`id, codigo, contrato_parte(papel, principal, pessoa:pessoa_id(nome, nome_curto, whatsapp, email)),
        imovel_id, imovel:imovel_id(nome),
        conta:conta_recebimento_id(chave_pix), beneficiario:beneficiario_id(remetente_nome, pessoa:pessoa_id(nome), conta:conta_padrao_id(chave_pix))`).in("id", contratoIds)
    : { data: [] };

  // Só o imóvel do menu; com "Todas", agrupa por imóvel.
  const lista = (contratos ?? []).filter((c) => !edif || c.imovel_id === edif)
    .sort((a, b) => ((a.imovel as unknown as { nome: string } | null)?.nome ?? "").localeCompare((b.imovel as unknown as { nome: string } | null)?.nome ?? "", "pt-BR", { numeric: true })
      || (a.codigo ?? "").localeCompare(b.codigo ?? "", "pt-BR", { numeric: true }));
  const grupos = new Map<string, { nome: string; lista: typeof lista }>();
  for (const c of lista) {
    const k = c.imovel_id ?? "";
    if (!grupos.has(k)) grupos.set(k, { nome: (c.imovel as unknown as { nome: string } | null)?.nome ?? "Sem imóvel", lista: [] });
    grupos.get(k)!.lista.push(c);
  }
  const nomes = Object.fromEntries((tipos ?? []).map((t) => [t.codigo, t.nome]));
  const mW = modelos?.find((m) => m.canal === "whatsapp");
  const mE = modelos?.find((m) => m.canal === "email");
  const config = (cfg?.valor ?? {}) as { remetente_nome?: string; pix_padrao?: string };

  return (
    <div>
      <Titulo>Cobranças</Titulo>
      <form className="mb-3 flex items-end gap-2 text-sm">
        <label className="flex flex-col gap-1"><span className="text-xs text-slate-600">Vencimentos até</span><input className="input" type="date" name="ate" defaultValue={limite} /></label>
        <label className="flex flex-col gap-1"><span className="text-xs text-slate-600">Enviar para</span>
          <select className="input" name="para" defaultValue={todos ? "todos" : ""}>
            <option value="">Locatário principal (ou contato de cobrança)</option>
            <option value="todos">Todos os locatários do contrato</option>
          </select>
        </label>
        <button className="btn-sec">Atualizar</button>
      </form>
      {!emailAutomatico() && !whatsappAutomatico() && (
        <Aviso>Envio automático ainda não configurado. Os botões abrem o WhatsApp ou o e-mail já com a mensagem pronta para você enviar. Quando houver WhatsApp Business e um e-mail exclusivo, o envio passa a ser direto.</Aviso>
      )}
      {!lista.length && <div className="card"><Vazio>Nenhuma cobrança em aberto com vencimento até {data(limite)}.</Vazio></div>}
      {[...grupos.entries()].map(([k, g], gi) => {
        const cor = CORES_EDIFICACAO[gi % CORES_EDIFICACAO.length];
        return (
      <section key={k} className="mb-6">
        <h2 className={`mb-2 border-l-4 pl-2 font-semibold ${cor.borda} ${cor.texto}`}>{g.nome} <span className="text-sm font-normal text-slate-500">· {g.lista.length} contrato(s)</span></h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {g.lista.map((c) => {
          const itens = (lancs ?? []).filter((l) => l.contrato_id === c.id);
          const partes = c.contrato_parte as unknown as Parte[];
          const locatarios = partes.filter((p) => p.papel === "locatario").sort((a, b) => Number(b.principal) - Number(a.principal));
          const contato = partes.find((p) => p.papel === "contato_cobranca") ?? locatarios[0];
          const destinatarios = (todos && locatarios.length ? locatarios : [contato]).filter(Boolean);
          // PIX e remetente do beneficiário do contrato; os padrões gerais só quando ele não tem os seus.
          const benef = c.beneficiario as unknown as { remetente_nome: string | null; pessoa: { nome: string } | null; conta: { chave_pix: string | null } | null } | null;
          const pix = (c.conta as unknown as { chave_pix: string } | null)?.chave_pix ?? benef?.conta?.chave_pix ?? config.pix_padrao ?? "";
          const remetente = benef?.remetente_nome ?? benef?.pessoa?.nome ?? config.remetente_nome;
          const unidade = `Sala ${[...new Set(itens.map((i) => i.unidade_codigo))].join(", ")}`;
          const base = {
            unidade, pix, remetente, nomesContas: nomes,
            // Contrato com várias salas/apts: a mensagem mostra cada conta do mês somada (as partes por sala ficam só na tela).
            itens: [...itens.reduce((m, i) => {
              const k = `${i.competencia}|${i.conta}`;
              const atual = m.get(k);
              if (atual) atual.valor += Number(i.saldo);
              else m.set(k, { conta: i.conta, valor: Number(i.saldo), competencia: i.competencia, vencimento: i.vencimento });
              return m;
            }, new Map<string, { conta: string; valor: number; competencia: string; vencimento: string }>()).values()].map((i) => ({ ...i, valor: Math.round(i.valor * 100) / 100 })),
          };
          const primeiroNome = (d?: Parte) => d?.pessoa.nome_curto ?? d?.pessoa.nome.split(" ")[0] ?? "";
          const w = montarCobranca({ ...base, nome: primeiroNome(contato), modelo: mW?.corpo ?? "{{itens}}" });
          const ultimo = historico?.find((h) => h.contrato_id === c.id);
          return (
            <div key={c.id} className="card">
              <div className="mb-2 flex items-baseline justify-between">
                <div><Link className="link font-semibold" href={`/contratos/${c.id}`}>{c.codigo ?? unidade}</Link> <span className="text-sm text-slate-600">· {nomesLocatarios(partes) || contato?.pessoa.nome}</span></div>
                <div className="text-right"><div className="font-semibold tabular-nums">{moeda(w.total)}</div>{ultimo && <div className="text-xs text-slate-500">último envio {data(ultimo.criado_em)} ({ultimo.canal})</div>}</div>
              </div>
              <table className="tbl mb-2"><tbody>
                {itens.map((i) => (<tr key={i.id}><td>{competencia(i.competencia)}</td><td>{nomes[i.conta] ?? i.conta}{new Set(itens.map((x) => x.unidade_codigo)).size > 1 ? ` · ${i.unidade_codigo}` : ""}</td><td>{data(i.vencimento)}</td><td className="num">{moeda(i.saldo)}</td></tr>))}
              </tbody></table>
              <p className="mb-2 text-xs text-slate-500">Assina: {remetente || "—"} · PIX: {pix || <span className="text-amber-700">sem chave (cadastre em Administração › Cobrança por beneficiário)</span>}</p>
              {destinatarios.map((d) => {
                const wd = montarCobranca({ ...base, nome: primeiroNome(d), modelo: mW?.corpo ?? "{{itens}}" });
                const ed = montarCobranca({ ...base, nome: primeiroNome(d), modelo: mE?.corpo ?? "{{itens}}", assunto: mE?.assunto });
                return (
                  <div key={d.pessoa.nome} className={destinatarios.length > 1 ? "mt-2 border-t border-slate-100 pt-2" : ""}>
                    {destinatarios.length > 1 && <div className="mb-1 text-xs font-medium text-slate-600">Para {d.pessoa.nome}</div>}
                    <BotoesEnvio contratoId={c.id} lancamentos={itens.map((i) => i.id)} whatsapp={d.pessoa.whatsapp ?? null} email={d.pessoa.email ?? null}
                      textoWhats={wd.texto} textoEmail={ed.texto} assunto={ed.assunto ?? "Cobrança"} autoEmail={emailAutomatico()} autoWhats={whatsappAutomatico()} podeEnviar={podeLancar(papel)} />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      </section>
        );
      })}
    </div>
  );
}