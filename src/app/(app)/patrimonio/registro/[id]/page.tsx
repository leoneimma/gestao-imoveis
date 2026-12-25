import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirVerPatrimonio } from "@/lib/auth";
import { data, numero, paraCampo } from "@/lib/format";
import { MOEDAS, codigoAto, nomeRegistro, valorAto } from "@/lib/patrimonio";
import { Aviso, Campo, LinkBtn, Titulo } from "@/components/ui";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { PaginaPdf } from "@/components/PaginaPdf";
import { excluirAto, removerPdf, salvarAto, salvarCertidao } from "../../acoes";
import { FormRegistro } from "../../formularios";
import { PartesCampos, type Parte } from "./PartesCampos";

type Ato = {
  id: string; tipo: string; numero: number; data: string | null; protocolo: string | null; natureza: string; resumo: string | null; valor: number | null; moeda: string;
  valor_fiscal: number | null; titulo: string | null; pagina: number | null; onus: boolean; cancelado_por_id: string | null; duvida: string | null; conferido_em: string | null; pat_ato_parte: Parte[];
};
type Certidao = { id: string; arquivo_id: string | null; emitida_em: string | null; folhas_recebidas: number | null; folhas_total: number | null; autenticidade: string | null; observacao: string | null };
type Arquivo = { id: string; nome: string; caminho: string | null; paginas: number | null; criado_em: string };

export default async function FichaRegistro({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ato?: string; arquivo?: string; pagina?: string; ok?: string; erro?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, podeEditar } = await exigirVerPatrimonio();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: r } = await supabase.from("pat_registro").select("*, imovel(id, nome), pat_ato(*, pat_ato_parte(*)), pat_certidao(*), pat_arquivo(*)").eq("id", id).maybeSingle();
  if (!r) notFound();
  const atos = (r.pat_ato as Ato[]).sort((a, b) => a.numero - b.numero || a.tipo.localeCompare(b.tipo));
  const arquivos = (r.pat_arquivo as Arquivo[]).sort((a, b) => a.criado_em.localeCompare(b.criado_em));
  const enviados = arquivos.filter((a) => a.caminho);
  const certidoes = (r.pat_certidao as Certidao[]).sort((a, b) => (a.emitida_em ?? "").localeCompare(b.emitida_em ?? ""));
  const imovel = r.imovel as { id: string; nome: string } | null;
  const ato = atos.find((a) => a.id === sp.ato) ?? null;
  const arquivo = enviados.find((a) => a.id === sp.arquivo) ?? enviados[0] ?? null;
  const pagina = Math.max(1, Number(sp.pagina) || ato?.pagina || 1);
  const url = arquivo ? (await supabase.storage.from("patrimonio").createSignedUrl(arquivo.caminho!, 3600)).data?.signedUrl : null;
  const pendentes = atos.filter((a) => !a.conferido_em).length;
  const porId = new Map(atos.map((a) => [a.id, a]));

  return (
    <div className="flex flex-col gap-4">
      <Titulo acoes={<LinkBtn sec href={imovel ? `/patrimonio/${imovel.id}` : "/patrimonio"}>{imovel ? `Ficha: ${imovel.nome}` : "Patrimônio"}</LinkBtn>}>{nomeRegistro(r)}{r.denominacao && ` · ${r.denominacao}`}</Titulo>
      {sp.erro && <Aviso tipo="erro">{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}
      <div className="card text-sm">
        <p className="text-slate-600">{[r.cartorio, r.relacao === "terceiro" && "registro de terceiro", r.cnm && `CNM ${r.cnm}`, r.livro && `livro ${r.livro}`, r.folha && `folha ${r.folha}`, r.aberto_em && `aberto em ${data(r.aberto_em)}`, r.lote && `lote ${r.lote}`, r.quadra && `quadra ${r.quadra}`, r.setor && `setor ${r.setor}`, r.area_m2 && `${numero(r.area_m2)} m²`].filter(Boolean).join(" · ")}</p>
        {r.descricao && <p className="mt-2">{r.descricao}</p>}
        {r.registro_anterior && <p className="mt-2 text-slate-600">Registro anterior: {r.registro_anterior}</p>}
        {r.observacao && <p className="mt-2 rounded-lg bg-slate-50 p-3">{r.observacao}</p>}
        {podeEditar && <details className="mt-3"><summary className="link">Editar dados do registro</summary><FormRegistro r={r} /></details>}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="card xl:sticky xl:top-4 xl:self-start">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <h2>PDF</h2>
            {enviados.length > 1 && enviados.map((a, i) => <Link key={a.id} className={a.id === arquivo?.id ? "text-sm font-semibold" : "link text-sm"} href={`?arquivo=${a.id}`}>arquivo {i + 1}</Link>)}
            {arquivo && <a className="link ml-auto text-sm" href={`/api/patrimonio/arquivos/${arquivo.id}#page=${pagina}`} target="_blank" rel="noopener">Abrir em outra aba</a>}
          </div>
          {url ? <PaginaPdf key={arquivo!.id} url={url} inicial={pagina} /> : arquivo
            ? <p className="text-sm text-slate-600">Não consegui abrir o arquivo guardado. Recarregue a página.</p>
            : <p className="text-sm text-slate-600">O PDF ainda não foi enviado{arquivos[0] && ` (${arquivos[0].nome})`}. {podeEditar && <Link className="link" href="/patrimonio/enviar">Enviar PDFs</Link>}</p>}
          {arquivo && podeEditar && <form action={removerPdf} className="mt-2"><input type="hidden" name="id" value={arquivo.id} /><input type="hidden" name="registro_id" value={id} /><BotaoConfirmar texto="apagar este PDF" pergunta={`Apagar o arquivo "${arquivo.nome}"? Os atos transcritos continuam.`} textoSim="Sim, apagar" /></form>}
        </div>

        <div className="flex flex-col gap-4">
          <div className="card">
            <h2 className="mb-2">Atos {atos.length > 0 && <span className="text-sm font-normal text-slate-500">· {pendentes ? `${pendentes} de ${atos.length} a conferir` : "todos conferidos"}</span>}</h2>
            {!atos.length && <p className="text-sm text-slate-500">Nenhum ato transcrito.</p>}
            <ul className="divide-y divide-slate-200">
              {atos.map((a) => (
                <li key={a.id} className={`py-2 text-sm ${a.id === ato?.id ? "-mx-2 rounded-lg bg-indigo-50 px-2" : ""}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link className="link" href={`?ato=${a.id}${sp.arquivo ? `&arquivo=${sp.arquivo}` : ""}`} scroll={false}>{codigoAto(a)}</Link>
                    <span>{data(a.data)}</span><span className="font-medium">{a.natureza}</span><span>{valorAto(a.valor, a.moeda)}</span>
                    {a.cancelado_por_id && <span className="badge bg-slate-100 text-slate-600">{a.onus ? "baixado" : "cancelado"} por {codigoAto(porId.get(a.cancelado_por_id)!)}</span>}
                    {a.onus && !a.cancelado_por_id && <span className="badge bg-red-100 text-red-800">ônus em aberto</span>}
                    <span className={`badge ml-auto ${a.conferido_em ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{a.conferido_em ? "conferido" : "a conferir"}</span>
                  </div>
                  {a.id !== ato?.id && a.duvida && <p className="mt-0.5 text-xs text-amber-800">Dúvida: {a.duvida}</p>}
                  {a.id === ato?.id && (podeEditar ? <FormAto key={a.id} a={a} atos={atos} registroId={id} /> : <DetalheAto a={a} />)}
                </li>
              ))}
            </ul>
            {podeEditar && <details className="mt-3"><summary className="link text-sm">Adicionar ato</summary><FormAto atos={atos} registroId={id} /></details>}
          </div>

          <div className="card" id="certidoes">
            <h2 className="mb-2">Certidões</h2>
            {!certidoes.length && <p className="text-sm text-slate-500">Nenhuma certidão informada.</p>}
            <ul className="space-y-2 text-sm">{certidoes.map((c) => (
              <li key={c.id}>
                {c.emitida_em ? `Emitida em ${data(c.emitida_em)}` : "Sem data"}{c.folhas_total ? ` · folhas ${c.folhas_recebidas ?? "?"} de ${c.folhas_total}` : ""}
                {c.folhas_total !== null && (c.folhas_recebidas ?? 0) < c.folhas_total && <span className="badge ml-2 bg-orange-100 text-orange-800">faltam folhas</span>}
                {c.autenticidade && <div className="break-all text-xs text-slate-500">Autenticidade: {c.autenticidade}</div>}
                {c.observacao && <div className="text-xs text-slate-500">{c.observacao}</div>}
                {podeEditar && <details><summary className="link text-xs">editar</summary><FormCertidao c={c} registroId={id} arquivos={arquivos} /></details>}
              </li>))}
            </ul>
            {podeEditar && <details className="mt-3"><summary className="link text-sm">Adicionar certidão</summary><FormCertidao registroId={id} arquivos={arquivos} /></details>}
          </div>
        </div>
      </div>
    </div>
  );
}

const partes = (a?: Ato) => [...(a?.pat_ato_parte ?? [])].sort((x, y) => x.ordem - y.ordem);

function DetalheAto({ a }: { a: Ato }) {
  return (
    <div className="mt-2 space-y-1 text-slate-700">
      {a.resumo && <p>{a.resumo}</p>}{a.titulo && <p>Título: {a.titulo}</p>}{a.protocolo && <p>Protocolo: {a.protocolo}</p>}{a.valor_fiscal !== null && <p>Avaliação fiscal: {valorAto(a.valor_fiscal, a.moeda)}</p>}
      <ul>{partes(a).map((p) => <li key={p.id}>{p.papel}: {p.nome} {p.fracao}</li>)}</ul>
    </div>
  );
}

function FormAto({ a, atos, registroId }: { a?: Ato; atos: Ato[]; registroId: string }) {
  return (
    <>
      <form action={salvarAto} className="mt-3 grid gap-3 sm:grid-cols-4">
        {/* "ato_id" e não "id": um campo chamado "id" faz o React perder o valor do botão clicado. */}
        {a && <input type="hidden" name="ato_id" value={a.id} />}
        <input type="hidden" name="registro_id" value={registroId} />
        {a?.duvida && <div className="sm:col-span-4"><Aviso>Dúvida na leitura: {a.duvida}</Aviso></div>}
        <Campo label="Tipo"><select className="input" name="tipo" defaultValue={a?.tipo ?? "R"}><option value="R">R (registro)</option><option value="AV">AV (averbação)</option><option value="T">Transcrição</option></select></Campo>
        <Campo label="Número"><input className="input" name="numero" inputMode="numeric" required defaultValue={a?.numero ?? ""} /></Campo>
        <Campo label="Data"><input className="input" type="date" name="data" defaultValue={a?.data ?? ""} /></Campo>
        <Campo label="Protocolo"><input className="input" name="protocolo" defaultValue={a?.protocolo ?? ""} /></Campo>
        <Campo label="Natureza" className="sm:col-span-4"><input className="input" name="natureza" required defaultValue={a?.natureza ?? ""} placeholder="ex.: Compra e venda" /></Campo>
        <Campo label="Moeda da época"><select className="input" name="moeda" defaultValue={a?.moeda ?? "R$"}>{MOEDAS.map((m) => <option key={m}>{m}</option>)}</select></Campo>
        <Campo label="Valor"><input className="input" name="valor" inputMode="decimal" defaultValue={paraCampo(a?.valor)} /></Campo>
        <Campo label="Avaliação fiscal"><input className="input" name="valor_fiscal" inputMode="decimal" defaultValue={paraCampo(a?.valor_fiscal)} /></Campo>
        <Campo label="Página do PDF"><input className="input" name="pagina" inputMode="numeric" defaultValue={a?.pagina ?? ""} /></Campo>
        <Campo label="Título (escritura, formal, mandado)" className="sm:col-span-4"><input className="input" name="titulo" defaultValue={a?.titulo ?? ""} /></Campo>
        <Campo label="Resumo" className="sm:col-span-4"><textarea className="input" name="resumo" rows={2} defaultValue={a?.resumo ?? ""} /></Campo>
        <div className="sm:col-span-4"><PartesCampos iniciais={partes(a)} /></div>
        <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" name="onus" defaultChecked={a?.onus} /> É um ônus (hipoteca, penhora, usufruto…)</label>
        <Campo label="Cancelado ou baixado pelo ato" className="sm:col-span-2"><select className="input" name="cancelado_por_id" defaultValue={a?.cancelado_por_id ?? ""}><option value="">não cancelado</option>{atos.filter((x) => x.id !== a?.id).map((x) => <option key={x.id} value={x.id}>{codigoAto(x)} · {x.natureza}</option>)}</select></Campo>
        <Campo label="Dúvida (some ao conferir)" className="sm:col-span-4"><input className="input" name="duvida" defaultValue={a?.duvida ?? ""} /></Campo>
        <div className="flex flex-wrap gap-2 sm:col-span-4">
          <button className="btn" name="acao" value="conferir">Salvar e marcar como conferido</button>
          <button className="btn-sec" name="acao" value="salvar">Salvar sem conferir</button>
        </div>
      </form>
      {a && <form action={excluirAto} className="mt-2"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="registro_id" value={registroId} /><BotaoConfirmar texto="excluir este ato" pergunta={`Excluir ${codigoAto(a)} da transcrição?`} /></form>}
    </>
  );
}

function FormCertidao({ c, registroId, arquivos }: { c?: Certidao; registroId: string; arquivos: Arquivo[] }) {
  return (
    <form action={salvarCertidao} className="mt-2 grid gap-2 sm:grid-cols-3">
      {c && <input type="hidden" name="id" value={c.id} />}
      <input type="hidden" name="registro_id" value={registroId} />
      <Campo label="Emitida em"><input className="input" type="date" name="emitida_em" defaultValue={c?.emitida_em ?? ""} /></Campo>
      <Campo label="Folhas recebidas"><input className="input" name="folhas_recebidas" inputMode="numeric" defaultValue={c?.folhas_recebidas ?? ""} /></Campo>
      <Campo label="Total de folhas"><input className="input" name="folhas_total" inputMode="numeric" defaultValue={c?.folhas_total ?? ""} /></Campo>
      <Campo label="Arquivo"><select className="input" name="arquivo_id" defaultValue={c?.arquivo_id ?? ""}><option value="">nenhum</option>{arquivos.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></Campo>
      <Campo label="Código de autenticidade" className="sm:col-span-2"><input className="input" name="autenticidade" defaultValue={c?.autenticidade ?? ""} /></Campo>
      <Campo label="Observação" className="sm:col-span-3"><input className="input" name="observacao" defaultValue={c?.observacao ?? ""} /></Campo>
      <div><button className="btn">Salvar certidão</button></div>
    </form>
  );
}
