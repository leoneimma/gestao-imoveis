import { exigirLancar } from "@/lib/auth";
import { opcoesContrato } from "@/lib/opcoes";
import { Titulo, Campo } from "@/components/ui";
import { ContratoCampos } from "@/components/ContratoCampos";
import { LocatariosCampos } from "@/components/LocatariosCampos";
import { criarContrato } from "../acoes";

export default async function NovoContrato({ searchParams }: { searchParams: Promise<{ imovel?: string }> }) {
  const { imovel } = await searchParams;
  const { supabase } = await exigirLancar();
  const o = await opcoesContrato(supabase);
  return (
    <div>
      <Titulo>Novo contrato</Titulo>
      <form action={criarContrato} className="card flex flex-col gap-5">
        <ContratoCampos {...o} imovelSel={imovel} />
        <LocatariosCampos pessoas={o.pessoas} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Campo label="Fiador"><select className="input" name="fiador_id"><option value="">—</option>{o.pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
          <Campo label="Aluguel"><input className="input" name="valor_ALUGUEL" /></Campo>
          <Campo label="Condomínio"><input className="input" name="valor_CONDOMINIO" /></Campo>
          <Campo label="IPTU mensal"><input className="input" name="valor_IPTU" /></Campo>
        </div>
        <div><button className="btn">Criar contrato</button></div>
      </form>
    </div>
  );
}
