import { exigirAdmin } from "@/lib/auth";
import { emailAutomatico, whatsappAutomatico } from "@/lib/envio";
import { Titulo, Campo, Aviso } from "@/components/ui";
import { salvarUsuario, removerUsuario, alternarPatrimonio, salvarConfigCobranca, salvarModeloMensagem, salvarContaBancaria, salvarCobrancaBeneficiario } from "./acoes";

const PAPEIS = { admin: "Administrador", operador: "Operador (lança aluguéis e gera contratos)", leitor: "Somente leitura" };

export default async function Admin({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await exigirAdmin();
  const [{ data: usuarios }, { data: perfis }, { data: cfg }, { data: modelos }, { data: pessoas }, { data: contas }, { data: benefs }] = await Promise.all([
    supabase.from("usuario_autorizado").select("*").order("email"),
    supabase.from("perfil").select("email, criado_em"),
    supabase.from("configuracao").select("valor").eq("chave", "cobranca").maybeSingle(),
    supabase.from("modelo_mensagem").select("*").order("canal"),
    supabase.from("pessoa").select("id, nome").order("nome"),
    supabase.from("conta_bancaria").select("*, titular:titular_id(nome)"),
    supabase.from("proprietario").select("id, pessoa_id, remetente_nome, conta_padrao_id, pessoa:pessoa_id(nome)").eq("ativo", true),
  ]);
  const c = (cfg?.valor ?? {}) as Record<string, string>;
  return (
    <div className="flex flex-col gap-4">
      <Titulo acoes={<a className="btn-sec" href="/admin/importar">Importar planilha antiga</a>}>Administração</Titulo>
      {sp.erro && <Aviso tipo="erro">{sp.erro}</Aviso>}
      {sp.ok && <Aviso tipo="ok">{sp.ok}</Aviso>}
      <div className="card">
        <h2 className="mb-2 font-semibold">Usuários autorizados</h2>
        <table className="tbl mb-3">
          <thead><tr><th>E-mail</th><th>Nome</th><th>Papel</th><th>Vê o patrimônio</th><th>Primeiro acesso</th><th></th></tr></thead>
          <tbody>{usuarios?.map((u) => (
            <tr key={u.email}><td>{u.email}</td><td>{u.nome}</td><td>{PAPEIS[u.papel as keyof typeof PAPEIS]}</td>
              <td><form action={alternarPatrimonio} className="flex items-center gap-2">
                <input type="hidden" name="email" value={u.email} /><input type="hidden" name="ver" value={u.ver_patrimonio ? "nao" : "sim"} />
                {u.ver_patrimonio ? "Sim" : "Não"} <button className="link text-xs">{u.ver_patrimonio ? "retirar" : "permitir"}</button></form></td>
              <td>{perfis?.find((p) => p.email === u.email) ? "já entrou" : "ainda não"}</td>
              <td><form action={removerUsuario}><input type="hidden" name="email" value={u.email} /><button className="text-xs text-red-600">remover</button></form></td></tr>
          ))}</tbody>
        </table>
        <form action={salvarUsuario} className="flex flex-wrap items-end gap-2">
          <Campo label="E-mail"><input className="input" type="email" name="email" required /></Campo>
          <Campo label="Nome"><input className="input" name="nome" /></Campo>
          <Campo label="Papel"><select className="input" name="papel">{Object.entries(PAPEIS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Campo>
          <button className="btn">Autorizar</button>
        </form>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <form action={salvarConfigCobranca} className="card flex flex-col gap-2">
          <h2 className="font-semibold">Cobrança · padrões gerais</h2>
          <p className="text-xs text-slate-500">Usados só quando o beneficiário do contrato não tem os seus (quadro abaixo).</p>
          <Campo label="Nome do remetente"><input className="input" name="remetente_nome" defaultValue={c.remetente_nome} /></Campo>
          <Campo label="E-mail remetente (para envio automático)"><input className="input" name="remetente_email" defaultValue={c.remetente_email} placeholder="Aluguéis <cobranca@seudominio.com.br>" /></Campo>
          <Campo label="Chave PIX padrão"><input className="input" name="pix_padrao" defaultValue={c.pix_padrao} /></Campo>
          <p className="text-xs text-slate-500">
            E-mail automático: {emailAutomatico() ? "ativo" : "desligado (falta RESEND_API_KEY)"}. WhatsApp automático: {whatsappAutomatico() ? "ativo" : "desligado (faltam WHATSAPP_TOKEN e WHATSAPP_PHONE_ID)"}.
            As chaves ficam nas variáveis de ambiente da Vercel, nunca no banco.
          </p>
          <div><button className="btn-sec">Salvar</button></div>
        </form>
        <div className="card scroll-mt-6" id="contas">
          <h2 className="mb-2 font-semibold">Contas bancárias</h2>
          <ul className="mb-2 text-sm">{contas?.map((k) => <li key={k.id}>{(k.titular as { nome: string }).nome} · {k.banco} {k.agencia}/{k.conta} · PIX {k.chave_pix}</li>)}</ul>
          <form action={salvarContaBancaria} className="grid grid-cols-3 gap-2">
            <Campo label="Titular"><select className="input" name="titular_id">{pessoas?.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Campo>
            <Campo label="Banco"><input className="input" name="banco" required /></Campo>
            <Campo label="Chave PIX"><input className="input" name="chave_pix" /></Campo>
            <Campo label="Agência"><input className="input" name="agencia" /></Campo>
            <Campo label="Conta"><input className="input" name="conta" /></Campo>
            <Campo label="Descrição"><input className="input" name="descricao" /></Campo>
            <label className="col-span-2 text-sm"><input type="checkbox" name="padrao" /> Conta padrão do proprietário</label>
            <div><button className="btn-sec">Adicionar</button></div>
          </form>
        </div>
      </div>

      <div className="card scroll-mt-6" id="cobranca">
        <h2 className="mb-1 font-semibold">Cobrança por beneficiário</h2>
        <p className="mb-3 text-xs text-slate-500">A mensagem de cobrança de cada contrato sai com o nome e a chave PIX do beneficiário do contrato. Sem nome de remetente, usa o nome da pessoa. Para outra chave PIX, cadastre a conta em Contas bancárias.</p>
        <table className="tbl">
          <thead><tr><th>Beneficiário</th><th>Assina a cobrança como</th><th>Conta e chave PIX</th><th></th></tr></thead>
          <tbody>
            {(benefs ?? []).map((b) => {
              const nome = (b.pessoa as unknown as { nome: string }).nome;
              const contasDele = (contas ?? []).filter((k) => k.titular_id === b.pessoa_id);
              const form = `cob-${b.id}`;
              return (
                <tr key={b.id}>
                  <td>{nome}<form id={form} action={salvarCobrancaBeneficiario}><input type="hidden" name="id" value={b.id} /></form></td>
                  <td><input form={form} className="input" name="remetente_nome" defaultValue={b.remetente_nome ?? ""} placeholder={nome} /></td>
                  <td><select form={form} className="input" name="conta_padrao_id" defaultValue={b.conta_padrao_id ?? ""}>
                    <option value="">{contasDele.length ? "— nenhuma" : "Nenhuma conta cadastrada"}</option>
                    {contasDele.map((k) => <option key={k.id} value={k.id}>{k.banco} {k.agencia ?? ""}/{k.conta ?? ""} · PIX {k.chave_pix ?? "—"}</option>)}
                  </select></td>
                  <td><button form={form} className="btn-sec">Salvar</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2 className="mb-1 font-semibold">Modelos de mensagem</h2>
        <p className="mb-2 text-xs text-slate-500">Campos: {"{{nome}} {{unidade}} {{competencia}} {{itens}} {{total}} {{vencimento}} {{pix}} {{remetente}}"}</p>
        <div className="grid gap-3 md:grid-cols-2">
          {modelos?.map((m) => (
            <form key={m.id} action={salvarModeloMensagem} className="flex flex-col gap-2">
              <input type="hidden" name="id" value={m.id} />
              <strong className="text-sm">{m.nome} · {m.canal}</strong>
              {m.canal === "email" && <input className="input" name="assunto" defaultValue={m.assunto ?? ""} />}
              <textarea className="input font-mono text-xs" rows={8} name="corpo" defaultValue={m.corpo} />
              <div><button className="btn-sec">Salvar</button></div>
            </form>
          ))}
        </div>
      </div>
    </div>
  );
}
