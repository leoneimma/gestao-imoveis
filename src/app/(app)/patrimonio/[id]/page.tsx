import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirVerPatrimonio } from "@/lib/auth";
import { data, moeda, numero } from "@/lib/format";
import { CLASSIFICACOES, DIREITOS, SITUACOES, codigoAto, mostrarFracao, nomeRegistro, somaInteiro, valorAto } from "@/lib/patrimonio";
import { Aviso, Badge, Campo, LinkBtn, Titulo } from "@/components/ui";
import { VIGENCIA, emVigor, type ContratoVigencia } from "@/lib/ocupacao";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { excluirTitularidade, salvarTitularidade } from "../acoes";
import { salvarMatricula } from "../../imoveis/acoes";
import { FormImovel, FormRegistro } from "../formularios";

type Titular = { id: string; nome: string; documento: string | null; observacao: string | null; pessoa: { id: string; data_obito: string | null } | null };
type Titularidade = { id: string; titular_id: string; direito: string; fracao_num: number; fracao_den: number; inicio: string | null; fim: string | null; presumida: boolean; observacao: string | null; pat_titular: Titular };
type Ato = { id: string; tipo: string; numero: number; data: string | null; natureza: string; valor: number | null; moeda: string; onus: boolean; cancelado_por_id: string | null; conferido_em: string | null };
type Registro = Record<string, unknown> & { id: string; tipo: string; numero: string; denominacao: string | null; cartorio: string; area_m2: number | null; descricao: string | null; pat_ato: Ato[]; pat_arquivo: { id: string; nome: string; caminho: string | null }[]; pat_certidao: { id: string; emitida_em: string | null; folhas_recebidas: number | null; folhas_total: number | null }[] };

const documentoFmt = (d: string | null) => (!d ? "" : d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5"));

export default async function FichaImovel({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, podeEditar } = await exigirVerPatrimonio();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ data: im }, { data: regs }, { data: tits }, { data: titulares }] = await Promise.all([
    supabase.from("imovel").select(`*, matricula_iptu(id, inscricao, descricao, area_m2, iptu_anual(ano, valor_anual)), unidade(id), contrato(id, codigo, ${VIGENCIA}), imovel_proprietario(percentual, proprietario:proprietario_id(pessoa:pessoa_id(nome)))`).eq("id", id).maybeSingle(),
    supabase.from("pat_registro").select("*, pat_ato(id, tipo, numero, data, natureza, valor, moeda, onus, cancelado_por_id, conferido_em), pat_arquivo(id, nome, caminho), pat_certidao(id, emitida_em, folhas_recebidas, folhas_total)").eq("imovel_id", id).order("numero"),
    supabase.from("pat_titularidade").select("*, pat_titular(id, nome, documento, observacao, pessoa:pessoa_id(id, data_obito))").eq("imovel_id", id).order("inicio"),
    supabase.from("pat_titular").select("id, nome").order("nome"),
  ]);
  if (!im) notFound();
  const registros = (regs ?? []) as unknown as Registro[];
  const todas = (tits ?? []) as unknown as Titularidade[];
  const vigentes = todas.filter((t) => !t.fim), passadas = todas.filter((t) => t.fim);
  const soma = somaInteiro(vigentes.filter((t) => t.direito !== "usufruto"));
  const comObito = [...new Map(vigentes.filter((t) => t.pat_titular.pessoa?.data_obito).map((t) => [t.titular_id, t.pat_titular])).values()];
  const onus = registros.flatMap((r) => r.pat_ato.filter((a) => a.onus && !a.cancelado_por_id).map((a) => ({ ...a, r })));
  const aConferir = registros.reduce((s, r) => s + r.pat_ato.filter((a) => !a.conferido_em).length, 0);
  const inscricoes = im.matricula_iptu as { id: string; inscricao: string; descricao: string | null; area_m2: number | null; iptu_anual: { ano: number; valor_anual: number }[] }[];
  const donos = im.imovel_proprietario as unknown as { percentual: number; proprietario: { pessoa: { nome: string } } }[];
  const vigentesContr = (im.contrato as unknown as (ContratoVigencia & { id: string; codigo: string | null })[]).filter((c) => emVigor(c));
  const dados: [string, string | null | undefined][] = [
    ["Tipo", CLASSIFICACOES[im.classificacao]], ["Endereço", [im.logradouro, im.numero, im.complemento, im.bairro, im.municipio_nome && `${im.municipio_nome}/${im.uf}`].filter(Boolean).join(", ")],
    ["Terreno", im.area_terreno_m2 && `${numero(im.area_terreno_m2)} m²`], ["Construção averbada", im.area_averbada_m2 && `${numero(im.area_averbada_m2)} m²`],
    ["Construção existente", im.area_construida_m2 && `${numero(im.area_construida_m2)} m²`], ["Inscrição de IPTU", inscricoes.map((m) => m.inscricao).join(", ")], ["CIB", im.cib],
    ["IRPF, Bens e Direitos", im.irpf_codigo && `grupo ${im.irpf_grupo ?? "?"}, código ${im.irpf_codigo}`], ["Ocupação", vigentesContr.length ? `Alugado, com ${vigentesContr.length} contrato(s) em vigor` : "Não alugado"], ["Quem vê", im.nos_alugueis ? "Toda a equipe" : "Só quem vê o patrimônio"],
    ...(im.zona === "rural" ? [["Código do INCRA", im.incra_codigo], ["CCIR", im.ccir], ["CAR", im.car], ["Módulo fiscal", im.modulo_fiscal_ha && `${numero(im.modulo_fiscal_ha, 4)} ha`], ["Georreferenciado", im.georreferenciado === null ? null : im.georreferenciado ? "Sim" : "Não"]] as [string, string | null][] : []),
  ];

  return (
    <div className="flex flex-col gap-4">
      <Titulo acoes={<LinkBtn sec href="/patrimonio">Todos os imóveis</LinkBtn>}>{im.nome}{im.apelido && ` · ${im.apelido}`} <Badge valor={im.situacao} label={SITUACOES[im.situacao]} /></Titulo>
      {sp.erro && <Aviso tipo="erro">{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}

      <div className="card">
        <h2 className="mb-2">Resumo</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {dados.map(([k, v]) => <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd>{v || <span className="text-slate-400">não informado</span>}</dd></div>)}
        </dl>
        {im.observacao && <p className="mt-3 whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm">{im.observacao}</p>}
        {podeEditar && <details className="mt-3"><summary className="link text-sm">Editar dados do imóvel</summary><FormImovel im={im} /></details>}
        {podeEditar && <details className="mt-2"><summary className="link text-sm">Inscrição e valor do IPTU</summary>
          {inscricoes.length > 0 && <ul className="mt-2 text-sm">{inscricoes.map((m) => <li key={m.id}>{[m.inscricao, m.descricao, m.area_m2 && `${numero(m.area_m2)} m²`, ...[...m.iptu_anual].sort((a, b) => b.ano - a.ano).map((a) => `${a.ano}: ${moeda(a.valor_anual)}`)].filter(Boolean).join(" · ")}</li>)}</ul>}
          <form action={salvarMatricula} className="mt-2 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <input type="hidden" name="imovel_id" value={im.id} /><input type="hidden" name="na_ficha" value="1" />
            <Campo label="Inscrição"><input className="input" name="inscricao" required /></Campo>
            <Campo label="Descrição"><input className="input" name="descricao" /></Campo>
            <Campo label="Área (m²)"><input className="input" name="area_m2" inputMode="decimal" /></Campo>
            <Campo label="Ano"><input className="input" name="ano" inputMode="numeric" /></Campo>
            <Campo label="Valor anual (R$)"><input className="input" name="valor_anual" inputMode="decimal" /></Campo>
            <div className="flex items-end"><button className="btn">Salvar</button></div>
          </form>
        </details>}
        <p className="mt-3 flex flex-wrap gap-4 text-sm">
          {vigentesContr.map((c) => <Link key={c.id} className="link" href={`/contratos/${c.id}`}>Contrato {c.codigo ?? ""}</Link>)}
          {!vigentesContr.length && <Link className="link" href={`/contratos/novo?imovel=${im.id}`}>Criar contrato de aluguel</Link>}
          {im.unidade.length > 0 && <Link className="link" href="/imoveis">Salas e apartamentos</Link>}
        </p>
      </div>

      <div className="card" id="registros">
        <h2 className="mb-2">Registro e ônus</h2>
        {onus.length === 0
          ? <p className="mb-3 text-sm text-slate-600">Nenhum ônus em aberto nos atos transcritos{aConferir > 0 && `, mas ${aConferir} ato(s) ainda estão a conferir`}. Para efeito legal, vale a certidão atualizada.</p>
          : <Aviso tipo="erro">Ônus em aberto: {onus.map((a) => `${a.natureza} (${codigoAto(a)}, ${nomeRegistro(a.r).toLowerCase()})`).join("; ")}</Aviso>}
        <div className="space-y-4">
          {registros.map((r) => {
            const cert = [...r.pat_certidao].sort((a, b) => (a.emitida_em ?? "").localeCompare(b.emitida_em ?? "")).at(-1);
            const pdf = r.pat_arquivo.find((a) => a.caminho);
            return (
              <section key={r.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Link className="link text-base" href={`/patrimonio/registro/${r.id}`}>{nomeRegistro(r)}</Link>
                  {r.denominacao && <span className="text-sm">{r.denominacao}</span>}
                  <span className="text-xs text-slate-500">{r.cartorio}{r.area_m2 ? ` · ${numero(r.area_m2)} m²` : ""}</span>
                  <span className="ml-auto text-sm">{pdf ? <a className="link" href={`/api/patrimonio/arquivos/${pdf.id}`} target="_blank" rel="noopener">abrir PDF</a> : <span className="text-slate-500">PDF ainda não enviado</span>}</span>
                </div>
                {cert && <p className="mt-1 text-xs text-slate-500">Última certidão: {data(cert.emitida_em) || "sem data"}{cert.folhas_total ? ` · folhas ${cert.folhas_recebidas ?? "?"} de ${cert.folhas_total}` : ""}</p>}
                {r.descricao && <p className="mt-2 text-sm text-slate-700">{r.descricao}</p>}
                <div className="mt-2 overflow-x-auto">
                  <table className="tbl">
                    <thead><tr><th>Ato</th><th>Data</th><th>Natureza</th><th className="num">Valor</th><th>Conferência</th></tr></thead>
                    <tbody>{ordenar(r.pat_ato).map((a) => (
                      <tr key={a.id}>
                        <td className="whitespace-nowrap"><Link className="link" href={`/patrimonio/registro/${r.id}?ato=${a.id}`}>{codigoAto(a)}</Link></td>
                        <td>{data(a.data)}</td>
                        <td>{a.natureza} {a.onus && <span className={`badge ${a.cancelado_por_id ? "bg-slate-100 text-slate-600" : "bg-red-100 text-red-800"}`}>{a.cancelado_por_id ? "ônus baixado" : "ônus em aberto"}</span>}{!a.onus && a.cancelado_por_id && <span className="badge bg-slate-100 text-slate-600">cancelado</span>}</td>
                        <td className="num whitespace-nowrap">{valorAto(a.valor, a.moeda)}</td>
                        <td>{a.conferido_em ? <span className="badge bg-green-100 text-green-800">conferido</span> : <span className="badge bg-amber-100 text-amber-800">a conferir</span>}</td>
                      </tr>))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
        {podeEditar && <details className="mt-3"><summary className="link text-sm">Adicionar matrícula ou transcrição</summary><FormRegistro imovelId={im.id} /></details>}
      </div>

      <div className="card" id="titulares">
        <h2 className="mb-1">Titulares</h2>
        <p className="mb-2 text-xs text-slate-500">É a propriedade do imóvel. Não muda os percentuais usados nos aluguéis e rateios{donos.length > 0 && ` (${donos.map((d) => `${d.proprietario.pessoa.nome} ${numero(d.percentual, 3)}%`).join(", ")})`}.</p>
        {vigentes.length > 0 && !soma && <Aviso tipo="erro">As frações da propriedade não somam 100%.</Aviso>}
        {comObito.length > 0 && <Aviso>Óbito registrado: {comObito.map((t) => `${t.nome} (${data(t.pessoa!.data_obito)})`).join("; ")}. A parte continua neste nome até o inventário constar da matrícula. Depois disso, informe a data de fim e acrescente os novos titulares.</Aviso>}
        <TabelaTitulares linhas={vigentes} imovelId={im.id} titulares={titulares ?? []} podeEditar={podeEditar} />
        {passadas.length > 0 && <details className="mt-3"><summary className="text-sm font-medium">Titulares anteriores ({passadas.length})</summary><TabelaTitulares linhas={passadas} imovelId={im.id} titulares={titulares ?? []} podeEditar={podeEditar} /></details>}
        {podeEditar && <details className="mt-3"><summary className="link text-sm">Adicionar titular</summary><FormTitularidade imovelId={im.id} titulares={titulares ?? []} /></details>}
      </div>
    </div>
  );
}

const ordenar = (atos: Ato[]) => [...atos].sort((a, b) => a.numero - b.numero || a.tipo.localeCompare(b.tipo));

function TabelaTitulares({ linhas, imovelId, titulares, podeEditar }: { linhas: Titularidade[]; imovelId: string; titulares: { id: string; nome: string }[]; podeEditar: boolean }) {
  if (!linhas.length) return <p className="text-sm text-slate-500">Nenhum titular informado.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="tbl">
        <thead><tr><th>Titular</th><th>Direito</th><th className="num">Fração</th><th>Período</th><th>Observação</th>{podeEditar && <th></th>}</tr></thead>
        <tbody>{linhas.map((t) => (
          <tr key={t.id}>
            <td>{t.pat_titular.pessoa ? <Link className="link" href={`/pessoas/${t.pat_titular.pessoa.id}`}>{t.pat_titular.nome}</Link> : t.pat_titular.nome}<div className="text-xs text-slate-500">{documentoFmt(t.pat_titular.documento)}</div></td>
            <td>{DIREITOS[t.direito]}</td>
            <td className="num whitespace-nowrap">{mostrarFracao(t.fracao_num, t.fracao_den)}{t.presumida && <div><span className="badge bg-amber-100 text-amber-800">presumida</span></div>}</td>
            <td>{t.inicio ? `desde ${data(t.inicio)}` : ""}{t.fim ? ` até ${data(t.fim)}` : ""}</td>
            <td className="text-xs">{t.observacao}{t.pat_titular.observacao && <div className="text-slate-500">{t.pat_titular.observacao}</div>}</td>
            {podeEditar && <td>
              <details><summary className="link text-xs">editar</summary><FormTitularidade t={t} imovelId={imovelId} titulares={titulares} /></details>
              <form action={excluirTitularidade}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="imovel_id" value={imovelId} /><BotaoConfirmar texto="retirar" pergunta="Retirar este titular do imóvel? Para guardar o histórico, prefira informar a data de fim." textoSim="Sim, retirar" /></form>
            </td>}
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}

function FormTitularidade({ t, imovelId, titulares }: { t?: Titularidade; imovelId: string; titulares: { id: string; nome: string }[] }) {
  return (
    <form action={salvarTitularidade} className="mt-2 grid min-w-[16rem] gap-2 sm:grid-cols-2">
      {t && <input type="hidden" name="id" value={t.id} />}
      <input type="hidden" name="imovel_id" value={imovelId} />
      <Campo label="Titular"><select className="input" name="titular_id" defaultValue={t?.titular_id ?? ""}><option value="">novo titular (preencha ao lado)</option>{titulares.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></Campo>
      {!t && <><Campo label="Nome do novo titular"><input className="input" name="novo_nome" /></Campo><Campo label="CPF ou CNPJ do novo titular"><input className="input" name="novo_documento" inputMode="numeric" /></Campo></>}
      <Campo label="Direito"><select className="input" name="direito" defaultValue={t?.direito ?? "plena"}>{Object.entries(DIREITOS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Campo>
      <Campo label="Fração (1/3 ou 33,5)"><input className="input" name="fracao" required defaultValue={t ? `${t.fracao_num}/${t.fracao_den}` : ""} /></Campo>
      <Campo label="Desde"><input className="input" type="date" name="inicio" defaultValue={t?.inicio ?? ""} /></Campo>
      <Campo label="Até (se deixou de ser dono)"><input className="input" type="date" name="fim" defaultValue={t?.fim ?? ""} /></Campo>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="presumida" defaultChecked={t?.presumida} /> Divisão presumida</label>
      <Campo label="Observação" className="sm:col-span-2"><input className="input" name="observacao" defaultValue={t?.observacao ?? ""} /></Campo>
      <div><button className="btn">Salvar titular</button></div>
    </form>
  );
}
