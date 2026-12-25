import { exigirEditarPatrimonio } from "@/lib/auth";
import { LinkBtn, Titulo } from "@/components/ui";
import { nomeRegistro } from "@/lib/patrimonio";
import { EnvioPdfs } from "./EnvioPdfs";

export default async function EnviarPdfs() {
  const { supabase } = await exigirEditarPatrimonio();
  const { data } = await supabase.from("pat_registro").select("id, tipo, numero, denominacao, imovel(nome), pat_arquivo(caminho)").order("numero");
  const registros = (data ?? []).map((r) => ({
    id: r.id as string, tipo: r.tipo as string, numero: r.numero as string,
    nome: [nomeRegistro(r), (r.imovel as unknown as { nome: string } | null)?.nome ?? "terceiro", r.denominacao].filter(Boolean).join(" · "),
    temPdf: (r.pat_arquivo as { caminho: string | null }[]).some((a) => a.caminho),
  }));
  return (
    <div>
      <Titulo acoes={<LinkBtn sec href="/patrimonio">Patrimônio</LinkBtn>}>Enviar PDFs dos registros</Titulo>
      <EnvioPdfs registros={registros} />
    </div>
  );
}
