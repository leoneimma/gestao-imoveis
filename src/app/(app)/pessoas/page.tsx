import Link from "next/link";
import { sessao, podeLancar } from "@/lib/auth";
import { data } from "@/lib/format";
import { Titulo, LinkBtn, Vazio } from "@/components/ui";

export default async function Pessoas({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { supabase, papel } = await sessao();
  let query = supabase.from("pessoa").select("id, nome, tipo, email, whatsapp, municipio_nome, uf, ativo, data_obito").order("nome");
  if (q) query = query.ilike("nome", `%${q}%`);
  const { data: pessoas } = await query;
  return (
    <div>
      <Titulo acoes={podeLancar(papel) && <LinkBtn href="/pessoas/nova">Nova pessoa</LinkBtn>}>Pessoas</Titulo>
      <form className="mb-3 flex gap-2"><input className="input max-w-xs" name="q" defaultValue={q} placeholder="Buscar por nome" /><button className="btn-sec">Buscar</button></form>
      <div className="card overflow-x-auto">
        {!pessoas?.length ? <Vazio>Nenhuma pessoa cadastrada.</Vazio> : (
          <table className="tbl">
            <thead><tr><th>Nome</th><th>Tipo</th><th>E-mail</th><th>WhatsApp</th><th>Cidade</th></tr></thead>
            <tbody>
              {pessoas.map((p) => (
                <tr key={p.id}>
                  <td><Link className="link" href={`/pessoas/${p.id}`}>{p.nome}</Link>{papel === "admin" && p.data_obito && <> <span className="badge bg-slate-200 text-slate-700">óbito em {data(p.data_obito)}</span></>}</td>
                  <td>{p.tipo}</td><td>{p.email}</td><td>{p.whatsapp}</td>
                  <td>{p.municipio_nome}{p.uf ? `/${p.uf}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
