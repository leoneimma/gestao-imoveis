import Link from "next/link";
import { exigirVerPatrimonio } from "@/lib/auth";
import { data, numero } from "@/lib/format";
import { SITUACOES, CLASSIFICACOES, codigoAto, mostrarFracao, nomeRegistro, somaInteiro } from "@/lib/patrimonio";
import { VIGENCIA, emVigor, type ContratoVigencia } from "@/lib/ocupacao";
import { Aviso, Badge, Campo, LinkBtn, Titulo, Vazio } from "@/components/ui";
import { FormImovel, FormRegistro } from "./formularios";

type Registro = {
  id: string; imovel_id: string | null; tipo: string; numero: string; denominacao: string | null; observacao: string | null;
  pat_ato: { conferido_em: string | null }[]; pat_arquivo: { caminho: string | null }[];
  pat_certidao: { emitida_em: string | null; folhas_recebidas: number | null; folhas_total: number | null }[];
};
type Titularidade = { direito: string; fim: string | null; fracao_num: number; fracao_den: number; presumida: boolean; pat_titular: { id: string; nome: string; pessoa: { data_obito: string | null } | null } };

export default async function Patrimonio({ searchParams }: { searchParams: Promise<{ q?: string; titular?: string; ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  const { supabase, podeEditar } = await exigirVerPatrimonio();
  const q = sp.q?.trim() ?? "";
  const [{ data: imoveis, error }, { data: registros }, { data: onus }, achados] = await Promise.all([
    supabase.from("imovel").select(`*, contrato(${VIGENCIA}), imovel_proprietario(percentual, proprietario:proprietario_id(pessoa:pessoa_id(nome))), pat_titularidade(direito, fim, fracao_num, fracao_den, presumida, pat_titular(id, nome, pessoa:pessoa_id(data_obito)))`).order("nome"),
    supabase.from("pat_registro").select("id, imovel_id, tipo, numero, denominacao, observacao, pat_ato(conferido_em), pat_arquivo(caminho), pat_certidao(emitida_em, folhas_recebidas, folhas_total)").order("numero"),
    supabase.from("vw_pat_onus_vigente").select("id, registro_id, imovel_id, tipo, numero, natureza"),
    q ? supabase.from("pat_pagina").select("arquivo_id, pagina, texto, pat_arquivo(registro_id, pat_registro(tipo, numero, denominacao))").textSearch("busca", q, { type: "websearch", config: "portuguese" }).limit(50) : null,
  ]);
  const regs = (registros ?? []) as unknown as Registro[];
  const doImovel = (id: string) => regs.filter((r) => r.imovel_id === id);
  const vigentes = (id: string) => ((imoveis?.find((i) => i.id === id)?.pat_titularidade ?? []) as unknown as Titularidade[]).filter((t) => !t.fim);
  const titulares = [...new Map((imoveis ?? []).flatMap((i) => vigentes(i.id)).map((t) => [t.pat_titular.id, t.pat_titular.nome])).entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  const lista = (imoveis ?? []).filter((i) => !sp.titular || vigentes(i.id).some((t) => t.pat_titular.id === sp.titular));
  const terceiros = regs.filter((r) => !r.imovel_id);
  const aConferir = regs.reduce((s, r) => s + r.pat_ato.filter((a) => !a.conferido_em).length, 0);
  const semPdf = regs.filter((r) => !r.pat_arquivo.some((a) => a.caminho)).length;

  return (
    <div className="flex flex-col gap-4">
      <Titulo acoes={podeEditar && <LinkBtn href="/patrimonio/enviar">Enviar PDFs</LinkBtn>}>Patrimônio</Titulo>
      {(sp.erro || error) && <Aviso tipo="erro">{sp.erro ?? error?.message}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}
      {(aConferir > 0 || semPdf > 0) && (
        <Aviso>
          {[aConferir > 0 && `${aConferir} ato(s) a conferir`, semPdf > 0 && `${semPdf} registro(s) sem o PDF`].filter(Boolean).join(" · ")}
          {semPdf > 0 && podeEditar && <> · <Link className="link" href="/patrimonio/enviar">enviar agora</Link></>}
        </Aviso>
      )}

      <form className="card flex flex-wrap items-end gap-3">
        <Campo label="Pesquisar no texto das matrículas" className="min-w-[14rem] flex-1"><input className="input" name="q" defaultValue={q} placeholder="ex.: usufruto, nome, rua" /></Campo>
        <Campo label="Titular"><select className="input" name="titular" defaultValue={sp.titular ?? ""}><option value="">Todos</option>{titulares.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}</select></Campo>
        <button className="btn">Filtrar</button>
        {(q || sp.titular) && <Link className="link pb-2 text-sm" href="/patrimonio">limpar</Link>}
      </form>

      {q && <Achados q={q} paginas={(achados?.data ?? []) as unknown as Achado[]} erro={achados?.error?.message} />}

      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Imóvel</th><th>Registro</th><th>Titulares</th><th className="num">Terreno (m²)</th><th className="num">Construção (m²)</th><th>Certidão</th><th>Situação</th></tr></thead>
          <tbody>
            {lista.map((i) => {
              const rs = doImovel(i.id);
              const ts = vigentes(i.id);
              const datas = rs.flatMap((r) => r.pat_certidao.map((c) => c.emitida_em)).filter((d): d is string => !!d).sort();
              const incompleta = rs.some((r) => r.pat_certidao.length > 0 && r.pat_certidao.every((c) => c.folhas_total !== null && (c.folhas_recebidas ?? 0) < c.folhas_total));
              const pend = rs.reduce((s, r) => s + r.pat_ato.filter((a) => !a.conferido_em).length, 0);
              const gravames = (onus ?? []).filter((o) => o.imovel_id === i.id);
              return (
                <tr key={i.id}>
                  <td><Link className="link" href={`/patrimonio/${i.id}`}>{i.nome}</Link>
                    <div className="text-xs text-slate-500">{[CLASSIFICACOES[i.classificacao], [i.logradouro, i.numero].filter(Boolean).join(", "), i.municipio_nome && `${i.municipio_nome}/${i.uf}`].filter(Boolean).join(" · ")}</div>
                    {(i.contrato as ContratoVigencia[]).some((c) => emVigor(c)) && <span className="badge bg-emerald-100 text-emerald-800">alugado</span>}</td>
                  <td>{!rs.length && <span className="text-slate-500">sem registro</span>}{rs.map((r) => <div key={r.id}><Link className="link whitespace-nowrap" href={`/patrimonio/registro/${r.id}`}>{nomeRegistro(r)}</Link></div>)}
                    {pend > 0 && <span className="badge bg-amber-100 text-amber-800">{pend} a conferir</span>}</td>
                  <td>{ts.map((t, k) => <div key={k}>{primeiros(t.pat_titular.nome)} {mostrarFracao(t.fracao_num, t.fracao_den)}{t.direito !== "plena" && ` (${t.direito === "nua" ? "nua-propriedade" : "usufruto"})`}{t.presumida && <span title="Divisão presumida: o registro não traz os percentuais"> *</span>}</div>)}
                    {!ts.length && donos(i.imovel_proprietario).map((d) => <div key={d.nome} title="Percentual usado nos aluguéis; falta informar o titular na ficha">{primeiros(d.nome)} {numero(d.percentual, 3)}% <span className="text-xs text-slate-500">(aluguéis)</span></div>)}
                    {ts.some((t) => t.pat_titular.pessoa?.data_obito) && <span className="badge bg-slate-200 text-slate-700" title="Um dos titulares tem data de óbito. Veja na ficha do imóvel.">óbito de titular</span>}
                    {ts.length > 0 && !somaInteiro(ts.filter((t) => t.direito !== "usufruto")) && <span className="badge bg-red-100 text-red-800">não soma 100%</span>}</td>
                  <td className="num">{numero(i.area_terreno_m2)}</td>
                  <td className="num">{numero(i.area_construida_m2 ?? i.area_averbada_m2)}</td>
                  <td>{rs.length ? data(datas.at(-1)) || "sem data" : ""}{incompleta && <div><span className="badge bg-orange-100 text-orange-800">faltam folhas</span></div>}</td>
                  <td><Badge valor={i.situacao} label={SITUACOES[i.situacao]} />{gravames.map((o) => <div key={o.id}><span className="badge bg-red-100 text-red-800">{o.natureza} ({codigoAto(o as { tipo: string; numero: number })})</span></div>)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!lista.length && <Vazio>Nenhum imóvel encontrado.</Vazio>}
        <p className="mt-2 text-xs text-slate-500">* Divisão presumida: o registro não traz os percentuais. A construção mostrada é a existente, quando informada; senão, a averbada.</p>
      </div>

      {terceiros.length > 0 && (
        <details className="card"><summary className="font-medium">Registros de terceiros, para referência ({terceiros.length})</summary>
          <ul className="mt-3 space-y-2 text-sm">{terceiros.map((r) => <li key={r.id}><Link className="link" href={`/patrimonio/registro/${r.id}`}>{nomeRegistro(r)}</Link> · {r.denominacao}<div className="text-xs text-slate-500">{r.observacao}</div></li>)}</ul>
        </details>
      )}
      {podeEditar && <>
        <details className="card"><summary className="font-medium">Novo imóvel</summary><FormImovel /></details>
        <details className="card"><summary className="font-medium">Novo registro de terceiro</summary><FormRegistro /></details>
      </>}
    </div>
  );
}

const donos = (l: unknown) => (l as { percentual: number; proprietario: { pessoa: { nome: string } } }[]).map((p) => ({ nome: p.proprietario.pessoa.nome, percentual: p.percentual }));
const primeiros = (nome: string) => (/^maria\s/i.test(nome) ? nome.split(" ").slice(0, 3).join(" ") : nome.split(" ")[0]);

type Achado = { arquivo_id: string; pagina: number; texto: string; pat_arquivo: { registro_id: string; pat_registro: { tipo: string; numero: string; denominacao: string | null } } };
function Achados({ q, paginas, erro }: { q: string; paginas: Achado[]; erro?: string }) {
  const termo = q.replace(/["-]/g, " ").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  const trecho = (t: string) => {
    const i = Math.max(0, t.toLowerCase().indexOf(termo) - 80);
    return `${i ? "…" : ""}${t.slice(i, i + 220).replace(/\s+/g, " ")}…`;
  };
  return (
    <div className="card">
      <h2 className="mb-2">Páginas com “{q}”</h2>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {!paginas.length ? <p className="text-sm text-slate-500">Nada encontrado. A pesquisa usa o texto dos PDFs já enviados.</p> : (
        <ul className="space-y-2 text-sm">{paginas.map((p) => (
          <li key={`${p.arquivo_id}-${p.pagina}`}>
            <Link className="link" href={`/patrimonio/registro/${p.pat_arquivo.registro_id}?arquivo=${p.arquivo_id}&pagina=${p.pagina}`}>{nomeRegistro(p.pat_arquivo.pat_registro)}, página {p.pagina}</Link>
            <div className="text-xs text-slate-500">{trecho(p.texto)}</div>
          </li>))}
        </ul>
      )}
    </div>
  );
}
