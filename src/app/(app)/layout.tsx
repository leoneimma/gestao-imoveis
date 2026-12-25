import { redirect } from "next/navigation";
import { podeVerPatrimonio, sessao } from "@/lib/auth";
import { MenuLateral, CabecalhoPagina } from "@/components/Navegacao";
import { sair, escolherEdificacao } from "./acoes-sessao";
import { edificacaoAtual } from "@/lib/edificacao-atual";
import { VIGENCIA, emVigor } from "@/lib/ocupacao";

const NOME_PAPEL = { admin: "Administrador", operador: "Operador", leitor: "Somente leitura" } as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, papel, supabase } = await sessao();
  // Quem não está na lista de autorizados é desconectado na hora.
  if (!papel) redirect("/auth/sair?erro=nao_autorizado");
  const [{ data: edificacoes }, patrimonio] = await Promise.all([
    supabase.from("imovel").select(`id, nome, apelido, contrato(${VIGENCIA})`).order("nome"),
    podeVerPatrimonio(supabase),
  ]);
  const edif = await edificacaoAtual(edificacoes);
  return (
    <div className="min-h-screen">
      <MenuLateral admin={papel === "admin"} patrimonio={patrimonio} email={user.email ?? ""} papel={NOME_PAPEL[papel]} sair={sair}
        edificacoes={(edificacoes ?? []).map((e) => ({ id: e.id, nome: e.nome, apelido: e.apelido, alugado: e.contrato.some((c) => emVigor(c)) }))} edif={edif} escolherEdificacao={escolherEdificacao} />
      <main className="px-4 py-5 lg:ml-64 lg:px-8 lg:py-7">
        <div className="mx-auto max-w-7xl">
          <CabecalhoPagina />
          {children}
        </div>
      </main>
    </div>
  );
}
