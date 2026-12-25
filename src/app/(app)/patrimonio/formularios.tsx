import { CodinomeCampos } from "@/components/CodinomeCampos";
import { Campo } from "@/components/ui";
import { paraCampo } from "@/lib/format";
import { CLASSIFICACOES, SITUACOES } from "@/lib/patrimonio";
import { salvarPatImovel, salvarRegistro } from "./acoes";

type Linha = Record<string, unknown>;
const campos = (l?: Linha) => (k: string) => (l?.[k] === null || l?.[k] === undefined ? "" : String(l[k]));

export function FormImovel({ im }: { im?: Linha }) {
  const v = campos(im);
  const temSalas = ((im?.unidade as unknown[] | undefined)?.length ?? 0) > 0;
  const texto = (nome: string, label: string, className = "") => <Campo label={label} className={className}><input className="input" name={nome} defaultValue={v(nome)} /></Campo>;
  const area = (nome: string, label: string) => <Campo label={label}><input className="input" name={nome} inputMode="decimal" defaultValue={paraCampo(im?.[nome])} /></Campo>;
  return (
    <form action={salvarPatImovel} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {im && <input type="hidden" name="id" value={v("id")} />}
      <CodinomeCampos codinome={v("nome")} apelido={v("apelido")} />
      <Campo label="Tipo"><select className="input" name="classificacao" defaultValue={v("classificacao")}><option value="">não informado</option>{Object.entries(CLASSIFICACOES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Campo>
      <Campo label="Situação"><select className="input" name="situacao" defaultValue={v("situacao") || "proprio"}>{Object.entries(SITUACOES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Campo>
      {temSalas ? <input type="hidden" name="nos_alugueis" value="sim" /> : <Campo label="Quem vê este imóvel"><select className="input" name="nos_alugueis" defaultValue={im?.nos_alugueis ? "sim" : "nao"}><option value="nao">Só quem vê o patrimônio</option><option value="sim">Toda a equipe</option></select></Campo>}
      {texto("logradouro", "Rua ou localidade", "sm:col-span-2")}{texto("numero", "Número")}{texto("complemento", "Complemento")}
      {texto("bairro", "Bairro")}{texto("cep", "CEP")}{texto("municipio_nome", "Município")}
      <Campo label="UF"><input className="input" name="uf" maxLength={2} defaultValue={v("uf")} /></Campo>
      {area("area_terreno_m2", "Terreno (m²)")}{area("area_averbada_m2", "Construção averbada (m²)")}{area("area_construida_m2", "Construção existente (m²)")}
      {texto("cib", "CIB")}{texto("irpf_grupo", "IRPF: grupo")}{texto("irpf_codigo", "IRPF: código")}
      <Campo label="Zona"><select className="input" name="zona" defaultValue={v("zona") || "urbana"}><option value="urbana">Urbana</option><option value="rural">Rural</option></select></Campo>
      <details className="sm:col-span-2 lg:col-span-4" open={v("zona") === "rural"}><summary className="text-sm font-medium">Dados do imóvel rural</summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {texto("incra_codigo", "Código do INCRA")}{texto("ccir", "CCIR")}{texto("car", "CAR")}{area("modulo_fiscal_ha", "Módulo fiscal (ha)")}
          <Campo label="Georreferenciado"><select className="input" name="georreferenciado" defaultValue={im?.georreferenciado === true ? "sim" : im?.georreferenciado === false ? "nao" : ""}><option value="">não informado</option><option value="sim">Sim</option><option value="nao">Não</option></select></Campo>
        </div>
      </details>
      <Campo label="Observação" className="sm:col-span-2 lg:col-span-4"><textarea className="input" name="observacao" rows={3} defaultValue={v("observacao")} /></Campo>
      <div><button className="btn">Salvar imóvel</button></div>
    </form>
  );
}

export function FormRegistro({ r, imovelId }: { r?: Linha; imovelId?: string }) {
  const v = campos(r);
  const texto = (nome: string, label: string, className = "") => <Campo label={label} className={className}><input className="input" name={nome} defaultValue={v(nome)} /></Campo>;
  return (
    <form action={salvarRegistro} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {r && <input type="hidden" name="id" value={v("id")} />}
      {imovelId && <input type="hidden" name="imovel_id" value={imovelId} />}
      <Campo label="Tipo"><select className="input" name="tipo" defaultValue={v("tipo") || "matricula"}><option value="matricula">Matrícula</option><option value="transcricao">Transcrição</option></select></Campo>
      <Campo label="Número"><input className="input" name="numero" required defaultValue={v("numero")} /></Campo>
      <Campo label="Cartório" className="sm:col-span-2"><input className="input" name="cartorio" required defaultValue={v("cartorio")} /></Campo>
      {texto("cnm", "CNM")}{texto("livro", "Livro")}{texto("folha", "Folha")}
      <Campo label="Aberto em"><input className="input" type="date" name="aberto_em" defaultValue={v("aberto_em")} /></Campo>
      {texto("denominacao", "Denominação (gleba, apelido)")}{texto("lote", "Lote")}{texto("quadra", "Quadra")}{texto("setor", "Setor")}
      <Campo label="Área (m²)"><input className="input" name="area_m2" inputMode="decimal" defaultValue={paraCampo(r?.area_m2)} /></Campo>
      {texto("registro_anterior", "Registro anterior", "sm:col-span-2")}
      <Campo label="Situação"><select className="input" name="situacao" defaultValue={v("situacao") || "ativo"}><option value="ativo">Ativo</option><option value="encerrado">Encerrado</option></select></Campo>
      <Campo label="Descrição e confrontações" className="sm:col-span-2 lg:col-span-4"><textarea className="input" name="descricao" rows={4} defaultValue={v("descricao")} /></Campo>
      <Campo label="Observação" className="sm:col-span-2 lg:col-span-4"><textarea className="input" name="observacao" rows={2} defaultValue={v("observacao")} /></Campo>
      <div><button className="btn">Salvar registro</button></div>
    </form>
  );
}
