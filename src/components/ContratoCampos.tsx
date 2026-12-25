import { Campo } from "./ui";
import { ValidaSalas } from "./ValidaSalas";
import { LABEL_STATUS_CONTRATO, paraCampo } from "@/lib/format";

type Opcao = { id: string; nome: string };
export type ContratoBase = Record<string, unknown>;

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

export function ContratoCampos({
  c, imoveis, proprietarios, pessoas, indices, unidades = [], salasSel = [], imovelSel,
}: {
  c?: ContratoBase;
  imoveis: Opcao[];
  unidades?: { id: string; codigo: string; situacao: string; imovel_id: string }[];
  salasSel?: string[];
  imovelSel?: string;
  proprietarios: Opcao[];
  pessoas: Opcao[];
  indices: { codigo: string; nome: string }[];
}) {
  const v = (k: string, d: unknown = "") => (c?.[k] ?? d) as string;
  const sel = (c?.indices as string[] | undefined) ?? ["IGPM", "IPCA"];
  const semSalas = imoveis.filter((im) => !unidades.some((u) => u.imovel_id === im.id));
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
      <fieldset className="col-span-2 rounded-lg border border-violet-200 bg-violet-50/50 p-3 md:col-span-6">
        <legend className="px-1 text-xs font-semibold text-violet-900">Sala(s)/apt(s) do contrato · ou o imóvel inteiro</legend>
        {imoveis.map((im) => {
          const salas = unidades.filter((u) => u.imovel_id === im.id).sort((a, b) => a.codigo.localeCompare(b.codigo, "pt-BR", { numeric: true }));
          if (!salas.length) return null;
          return (
            <div key={im.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1 text-sm">
              <span className="w-28 font-medium text-violet-900">{im.nome}</span>
              {salas.map((u) => (
                <label key={u.id} className="flex items-center gap-1">
                  <input type="checkbox" name="unidades" value={u.id} data-imovel={u.imovel_id} defaultChecked={salasSel.includes(u.id)} /> {u.codigo}
                  <span className="text-xs text-slate-400">({u.situacao.replace("_", " ")})</span>
                </label>
              ))}
            </div>
          );
        })}
        {semSalas.length > 0 && (
          <details className="py-1 text-sm" open={semSalas.some((im) => im.id === imovelSel)}>
            <summary className="cursor-pointer font-medium text-violet-900">Imóvel inteiro, sem divisão em salas/apts ({semSalas.length})</summary>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {semSalas.map((im) => (
                <label key={im.id} className="flex items-center gap-1">
                  <input type="checkbox" name="unidades" value={`inteiro:${im.id}`} data-imovel={im.id} defaultChecked={im.id === imovelSel} /> {im.nome}
                </label>
              ))}
            </div>
          </details>
        )}
        <p className="mt-1 text-xs text-slate-500">Marque uma ou mais salas/apts do mesmo imóvel, ou um imóvel inteiro.</p>
        <ValidaSalas />
      </fieldset>
      <Campo label="Código (ex.: 10-2024)"><input className="input" name="codigo" defaultValue={v("codigo")} /></Campo>
      <Campo label="Status"><select className="input" name="status" defaultValue={v("status", "minuta")}>{Object.entries(LABEL_STATUS_CONTRATO).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Campo>
      <Campo label="Finalidade" className="md:col-span-2"><input className="input" name="finalidade" defaultValue={v("finalidade", "comercial")} /></Campo>

      <Campo label="Locador (no contrato)" className="md:col-span-2"><select className="input" name="locador_id" required defaultValue={v("locador_id")}>{proprietarios.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
      <Campo label="Beneficiário (recebe e declara)" className="md:col-span-2"><select className="input" name="beneficiario_id" defaultValue={v("beneficiario_id")}>{proprietarios.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
      <Campo label="Imobiliária (opcional)"><select className="input" name="administradora_id" defaultValue={v("administradora_id")}><option value="">—</option>{pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
      <Campo label="Taxa adm. %"><input className="input" name="taxa_administracao_pct" inputMode="decimal" defaultValue={paraCampo(v("taxa_administracao_pct"))} /></Campo>

      <Campo label="Assinatura"><input className="input" type="date" name="data_assinatura" defaultValue={v("data_assinatura")} /></Campo>
      <Campo label="Início"><input className="input" type="date" name="inicio" required defaultValue={v("inicio")} /></Campo>
      <Campo label="Prazo (meses)"><input className="input" name="prazo_meses" defaultValue={v("prazo_meses", 12)} /></Campo>
      <Campo label="Fim (vazio = calcular)"><input className="input" type="date" name="fim" defaultValue={v("fim")} /></Campo>
      <Campo label="Dia de vencimento"><input className="input" name="dia_vencimento" defaultValue={v("dia_vencimento", 10)} /></Campo>
      <div className="flex flex-col justify-end gap-1 text-sm">
        <label><input type="checkbox" name="vencimento_mes_seguinte" defaultChecked={(c?.vencimento_mes_seguinte as boolean) ?? true} /> Vence no mês seguinte</label>
        <label><input type="checkbox" name="prorrogacao_automatica" defaultChecked={(c?.prorrogacao_automatica as boolean) ?? true} /> Prorroga automaticamente</label>
      </div>

      <div className="col-span-2 md:col-span-3">
        <span className="text-xs font-medium text-slate-600">Índices de reajuste</span>
        <div className="mt-1 flex flex-wrap gap-3 text-sm">
          {indices.map((i) => (<label key={i.codigo}><input type="checkbox" name="indices" value={i.codigo} defaultChecked={sel.includes(i.codigo)} /> {i.nome}</label>))}
        </div>
      </div>
      <Campo label="Critério"><select className="input" name="criterio_reajuste" defaultValue={v("criterio_reajuste", "maior")}><option value="maior">Maior índice</option><option value="media">Média</option><option value="unico">Índice único</option></select></Campo>
      <Campo label="Mês-base do reajuste"><select className="input" name="mes_base_reajuste" defaultValue={v("mes_base_reajuste")}><option value="">Mês do início</option>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></Campo>
      <Campo label="Correção em atraso"><select className="input" name="indice_correcao" defaultValue={v("indice_correcao", "IPCA")}>{indices.map((i) => <option key={i.codigo} value={i.codigo}>{i.nome}</option>)}</select></Campo>

      <Campo label="Multa atraso %"><input className="input" name="multa_atraso_pct" inputMode="decimal" defaultValue={paraCampo(v("multa_atraso_pct", 5))} /></Campo>
      <Campo label="Juros ao mês %"><input className="input" name="juros_mes_pct" inputMode="decimal" defaultValue={paraCampo(v("juros_mes_pct", 1))} /></Campo>
      <div className="flex items-end text-sm"><label><input type="checkbox" name="juros_compostos" defaultChecked={(c?.juros_compostos as boolean) ?? true} /> Juros compostos</label></div>
      <Campo label="Multa rescisória (aluguéis)"><input className="input" name="multa_rescisoria_alugueis" inputMode="decimal" defaultValue={paraCampo(v("multa_rescisoria_alugueis", 2))} /></Campo>
      <Campo label="Aviso prévio (dias)"><input className="input" name="aviso_previo_dias" defaultValue={v("aviso_previo_dias", 30)} /></Campo>
      <Campo label="Observação" className="col-span-2 md:col-span-6"><textarea className="input" rows={2} name="observacao" defaultValue={v("observacao")} /></Campo>
    </div>
  );
}
