import Link from "next/link";
import { podeLancar, podeVerPatrimonio, sessao } from "@/lib/auth";
import { moeda, LABEL_SITUACAO, numero, paraCampo } from "@/lib/format";
import { VIGENCIA, contratosDaSala, emVigor, situacaoSala, type ContratoVigencia } from "@/lib/ocupacao";
import { Titulo, Campo, Badge, Vazio, Aviso } from "@/components/ui";
import { EnderecoCampos } from "@/components/EnderecoCampos";
import { CodinomeCampos } from "@/components/CodinomeCampos";
import { ColarDados } from "@/components/ColarDados";
import { ProprietariosCampos } from "@/components/ProprietariosCampos";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { RecolherTodas } from "@/components/RecolherTodas";
import { CORES_EDIFICACAO as CORES } from "@/lib/cores-edificacao";
import { salvarImovel, salvarUnidade, salvarProprietario, removerProprietario, salvarMatricula } from "./acoes";

type Unidade = Record<string, unknown> & { id: string; codigo: string; situacao: string; gravada?: string };

export default async function Imoveis({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const aviso = await searchParams;
  const { supabase, papel } = await sessao();
  const verPatrimonio = await podeVerPatrimonio(supabase);
  const admin = papel === "admin";
  const [{ data: lista }, { data: pessoas }, { data: proprietarios }] = await Promise.all([
    supabase.from("imovel").select(`*, unidade(*, contrato_unidade(contrato:contrato_id(${VIGENCIA}))), contrato(id, codigo, ${VIGENCIA}), matricula_iptu(*, iptu_anual(*)),
      imovel_proprietario(percentual, proprietario_id, proprietario:proprietario_id(id, pessoa:pessoa_id(id, nome)))`).order("nome"),
    supabase.from("pessoa").select("id, nome").order("nome"),
    supabase.from("proprietario").select("id, pessoa:pessoa_id(nome)"),
  ]);
  const vigentes = (im: { contrato: unknown }) => (im.contrato as (ContratoVigencia & { id: string; codigo: string | null })[]).filter((c) => emVigor(c));
  // Alugados primeiro; dentro de cada grupo, por nome.
  const imoveis = [...(lista ?? [])].sort((a, b) => Number(vigentes(b).length > 0) - Number(vigentes(a).length > 0));
  const alugados = imoveis.filter((im) => vigentes(im).length).length;
  const nomeProp = (id: unknown) => (proprietarios ?? []).find((p) => p.id === id)?.pessoa as unknown as { nome: string } | undefined;
  const anoAtual = new Date().getFullYear();
  // Quem usa a sala/apt só pode ser proprietário do próprio imóvel.
  const donosDaEdif = (im: { imovel_proprietario: unknown }) =>
    (im.imovel_proprietario as { proprietario: { id: string; pessoa: { nome: string } } }[]).map((ip) => ({ id: ip.proprietario.id, pessoa: ip.proprietario.pessoa }));

  return (
    <div>
      <Titulo>Imóveis e salas/apts</Titulo>
      {aviso.erro && <Aviso tipo="erro">{aviso.erro}</Aviso>}
      {aviso.ok && <Aviso tipo="ok">{aviso.ok}</Aviso>}
      {!imoveis.length && <div className="card mb-4"><Vazio>Nenhum imóvel cadastrado.</Vazio></div>}
      {(imoveis.length) > 1 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-slate-600">{alugados} alugado(s) e {imoveis.length - alugados} não alugado(s) · clique no nome para abrir ou recolher</span>
          <RecolherTodas />
        </div>
      )}
      {imoveis.map((im, idx) => {
        const cor = CORES[idx % CORES.length];
        const donos = (im.imovel_proprietario as unknown as { percentual: number; proprietario: { pessoa: { nome: string } } }[])
          .map((p) => `${p.proprietario.pessoa.nome.split(" ")[0]} ${numero(p.percentual, 3)}%`).join(" · ");
        const contratos = vigentes(im);
        const unidades = ((im.unidade ?? []) as Unidade[]).map((u): Unidade => ({ ...u, gravada: u.situacao, situacao: situacaoSala(u.situacao, contratosDaSala(u.contrato_unidade)) })).sort((a, b) => a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true }));
        const mats = (im.matricula_iptu ?? []) as { id: string; inscricao: string; descricao: string; area_m2: number; iptu_anual: { ano: number; valor_anual: number }[] }[];
        return (
          <details key={im.id} data-edificacao open={(imoveis.length) <= 3} className={`card group mb-5 overflow-hidden border-l-4 !p-0 ${cor.borda}`}>
            <summary className={`flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-5 py-3 ${cor.faixa} [&::-webkit-details-marker]:hidden`}>
              <span className={`flex items-center gap-2 ${cor.texto}`}>
                <span className="inline-block transition-transform group-open:rotate-90">▶</span>
                <span className="text-lg font-semibold">{im.nome}</span>
                {im.apelido && <span className="text-sm">{im.apelido}</span>}
                <span className={`badge ${contratos.length ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{contratos.length ? "Alugado" : "Não alugado"}</span>
                <span className="text-sm font-normal opacity-75">{unidades.length > 0 && `· ${unidades.length} sala(s)/apt(s)`}{donos && ` · ${donos}`}</span>
              </span>
              <span className="text-sm text-slate-600">{[im.logradouro, im.numero, im.bairro, im.municipio_nome && `${im.municipio_nome}/${im.uf}`].filter(Boolean).join(", ")}</span>
            </summary>
            <div className="px-5 pb-5 pt-3">
            <p className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {verPatrimonio && <Link className="link" href={`/patrimonio/${im.id}`}>Ficha do imóvel: matrícula, áreas e titulares</Link>}
              {contratos.length > 0 && <span>Em vigor: {contratos.map((c, i) => <span key={c.id}>{i > 0 && ", "}<Link className="link" href={`/contratos/${c.id}`}>{c.codigo ?? "contrato"}</Link></span>)}</span>}
              {!contratos.length && podeLancar(papel) && <Link className="link" href={`/contratos/novo?imovel=${im.id}`}>Criar contrato de aluguel</Link>}
            </p>
            <Proprietarios imovelId={im.id} admin={admin}
              lista={im.imovel_proprietario as unknown as { percentual: number; proprietario_id: string; proprietario: { pessoa: { id: string; nome: string } } }[]} />
            {unidades.length > 0 && <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Sala/apt</th><th>Situação</th><th className="num">Área total (m²)</th><th className="num">Condomínio</th><th className="num">IPTU/mês</th><th className="num">Aluguel ref.</th><th>Medidor RGE</th><th></th></tr></thead>
                <tbody>
                  {unidades.map((u) => (
                    <tr key={u.id}>
                      <td className="font-medium">{u.codigo}</td>
                      <td><Badge valor={u.situacao} label={LABEL_SITUACAO[u.situacao]} />{u.usuario_proprietario_id ? <span className="ml-1 text-xs text-slate-500">{nomeProp(u.usuario_proprietario_id)?.nome}</span> : null}</td>
                      <td className="num">{numero(u.area_total_m2 as number)}</td>
                      <td className="num">{moeda(u.condominio_padrao as number)}</td>
                      <td className="num">{moeda(u.iptu_mensal_padrao as number)}</td>
                      <td className="num">{moeda(u.aluguel_referencia as number)}</td>
                      <td>{u.medidor_rge as string}</td>
                      <td>{admin && <details><summary className="link cursor-pointer text-xs">editar</summary><FormUnidade u={u} imovelId={im.id} mats={mats} proprietarios={donosDaEdif(im)} /></details>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>}
            <div className="mt-3 text-sm">
              <strong>Inscrições de IPTU: </strong>
              {mats.length === 0 && <span className="text-slate-500">nenhuma</span>}
              <ul className="mt-1">
                {mats.map((m) => (
                  <li key={m.id}>{m.inscricao} {m.descricao && `· ${m.descricao}`} {m.area_m2 ? `· ${numero(m.area_m2)} m²` : ""} · {m.iptu_anual.sort((a, b) => b.ano - a.ano).map((a) => `${a.ano}: ${moeda(a.valor_anual)}`).join(" · ")}</li>
                ))}
              </ul>
            </div>
            {admin && (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <details className="rounded border border-slate-200 p-3 md:col-span-2"><summary className="cursor-pointer text-sm font-medium">Editar imóvel (codinome, apelido e endereço)</summary>
                  <form action={salvarImovel} className="mt-3 flex flex-col gap-3">
                    <input type="hidden" name="id" value={im.id} />
                    <ColarDados modo="edificacao" />
                    <div className="grid gap-3 sm:grid-cols-3"><CodinomeCampos codinome={im.nome} apelido={im.apelido} /><Campo label="Tipo"><input className="input" name="tipo" defaultValue={im.tipo} /></Campo></div>
                    <EnderecoCampos inicial={im} />
                    <div><button className="btn">Salvar</button></div>
                  </form>
                </details>
                <details className="rounded border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-medium">Nova sala/apt</summary><FormUnidade imovelId={im.id} mats={mats} proprietarios={donosDaEdif(im)} /></details>
                <details className="rounded border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-medium">Adicionar ou alterar proprietário</summary>
                  <form action={salvarProprietario} className="mt-2 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="imovel_id" value={im.id} />
                    <Campo label="Pessoa"><select className="input" name="pessoa_id" required defaultValue=""><option value="" disabled>— escolha a pessoa —</option>{pessoas?.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
                    <Campo label="Percentual (%)"><input className="input w-24" name="percentual" required inputMode="decimal" placeholder="ex.: 33,5" /></Campo>
                    <button className="btn">Salvar</button>
                  </form>
                </details>
                <details className="rounded border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-medium">Inscrição e IPTU anual</summary>
                  <form action={salvarMatricula} className="mt-2 grid grid-cols-3 gap-2">
                    <input type="hidden" name="imovel_id" value={im.id} />
                    <Campo label="Inscrição"><input className="input" name="inscricao" required /></Campo>
                    <Campo label="Descrição"><input className="input" name="descricao" /></Campo>
                    <Campo label="Área (m²)"><input className="input" name="area_m2" inputMode="decimal" /></Campo>
                    <Campo label="Ano"><input className="input" name="ano" defaultValue={anoAtual} /></Campo>
                    <Campo label="Valor anual (R$)"><input className="input" name="valor_anual" inputMode="decimal" /></Campo>
                    <div className="flex items-end"><button className="btn">Salvar</button></div>
                  </form>
                </details>
                <p className="rounded border border-slate-200 p-3 text-sm">O rateio do IPTU entre as salas/apts fica na tela <Link href={`/iptu?imovel=${im.id}`} className="font-medium text-sky-700 underline">IPTU e rateio</Link>.</p>
              </div>
            )}
            </div>
          </details>
        );
      })}
      {admin && (
        <details className="card"><summary className="cursor-pointer font-medium">Novo imóvel</summary>
          <form action={salvarImovel} className="mt-3 flex flex-col gap-3">
            <ColarDados modo="edificacao" />
            <div className="grid gap-3 sm:grid-cols-3"><CodinomeCampos /><Campo label="Tipo"><input className="input" name="tipo" defaultValue="comercial" /></Campo></div>
            <EnderecoCampos />
            <ProprietariosCampos pessoas={pessoas ?? []} />
            <div><button className="btn">Salvar</button></div>
          </form>
        </details>
      )}
    </div>
  );
}

function FormUnidade({ u, imovelId, mats, proprietarios }: { u?: Unidade; imovelId: string; mats: { id: string; inscricao: string }[]; proprietarios: { id: string; pessoa: unknown }[] }) {
  const v = (k: string) => (u?.[k] as string | number | null | undefined) ?? "";
  return (
    <form action={salvarUnidade} className="mt-2 grid min-w-[36rem] grid-cols-4 gap-2">
      <input type="hidden" name="id" value={u?.id ?? ""} />
      <input type="hidden" name="imovel_id" value={imovelId} />
      <Campo label="Código"><input className="input" name="codigo" required defaultValue={v("codigo")} /></Campo>
      <Campo label="Andar"><input className="input" name="andar" defaultValue={v("andar")} /></Campo>
      <Campo label="Situação">{u?.situacao === "alugada" ? <><input type="hidden" name="situacao" value={u.gravada} /><span className="input bg-slate-50">Alugada, pelo contrato</span></> : <select className="input" name="situacao" defaultValue={v("situacao") || "vaga"}>{Object.entries(LABEL_SITUACAO).filter(([k]) => k !== "alugada").map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}</Campo>
      <Campo label="Proprietário usuário"><select className="input" name="usuario_proprietario_id" defaultValue={v("usuario_proprietario_id")}><option value="">—</option>{proprietarios.length === 0 && <option disabled>Cadastre os proprietários do imóvel</option>}{proprietarios.map((p) => <option key={p.id} value={p.id}>{(p.pessoa as { nome: string }).nome}</option>)}</select></Campo>
      <Campo label="Área privativa (m²)"><input className="input" name="area_privativa_m2" inputMode="decimal" defaultValue={paraCampo(v("area_privativa_m2"))} /></Campo>
      <Campo label="Sacada (m²)"><input className="input" name="area_sacada_m2" inputMode="decimal" defaultValue={paraCampo(v("area_sacada_m2"))} /></Campo>
      <Campo label="Banheiros (m²)"><input className="input" name="area_banheiro_m2" inputMode="decimal" defaultValue={paraCampo(v("area_banheiro_m2"))} /></Campo>
      <Campo label="Área total (m²)"><input className="input" name="area_total_m2" inputMode="decimal" defaultValue={paraCampo(v("area_total_m2"))} /></Campo>
      <Campo label="Inscrição de IPTU"><select className="input" name="matricula_id" defaultValue={v("matricula_id")}><option value="">—</option>{mats.map((m) => <option key={m.id} value={m.id}>{m.inscricao}</option>)}</select></Campo>
      <Campo label="Condomínio (R$)"><input className="input" name="condominio_padrao" inputMode="decimal" defaultValue={paraCampo(v("condominio_padrao"))} /></Campo>
      <Campo label="IPTU mensal (R$)"><input className="input" name="iptu_mensal_padrao" inputMode="decimal" defaultValue={paraCampo(v("iptu_mensal_padrao"))} /></Campo>
      <Campo label="Aluguel ref. (R$)"><input className="input" name="aluguel_referencia" inputMode="decimal" defaultValue={paraCampo(v("aluguel_referencia"))} /></Campo>
      <Campo label="Medidor RGE"><input className="input" name="medidor_rge" defaultValue={v("medidor_rge")} /></Campo>
      <Campo label="Código RGE"><input className="input" name="codigo_rge" defaultValue={v("codigo_rge")} /></Campo>
      <Campo label="Código CORSAN"><input className="input" name="codigo_corsan" defaultValue={v("codigo_corsan")} /></Campo>
      <div className="flex items-end"><button className="btn">Salvar</button></div>
    </form>
  );
}

function Proprietarios({ imovelId, admin, lista }: { imovelId: string; admin: boolean; lista: { percentual: number; proprietario_id: string; proprietario: { pessoa: { id: string; nome: string } } }[] }) {
  const total = Math.round(lista.reduce((s, p) => s + Number(p.percentual), 0) * 1000) / 1000;
  return (
    <div className="mb-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <strong>Proprietários:</strong>
        {lista.length === 0 && <span className="text-amber-700">nenhum cadastrado</span>}
        {[...lista].sort((a, b) => b.percentual - a.percentual).map((ip) => (
          <span key={ip.proprietario_id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5">
            <Link href={`/pessoas/${ip.proprietario.pessoa.id}`} className="link">{ip.proprietario.pessoa.nome}</Link> {numero(ip.percentual, 3)}%
            {admin && (
              <form action={removerProprietario} className="inline">
                <input type="hidden" name="imovel_id" value={imovelId} /><input type="hidden" name="proprietario_id" value={ip.proprietario_id} />
                <BotaoConfirmar texto="×" pergunta={`Remover ${ip.proprietario.pessoa.nome} deste imóvel?`} textoSim="Sim, remover" />
              </form>
            )}
          </span>
        ))}
        {lista.length > 0 && total !== 100 && <span className="text-amber-700">· somam {numero(total, 3)}%, faltam {numero(100 - total, 3)}%</span>}
      </div>
    </div>
  );
}
