import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase-server";

export type Papel = "admin" | "operador" | "leitor";

export async function sessao() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { data: papel } = await supabase.rpc("papel_atual");
  return { supabase, user: data.user, papel: (papel ?? null) as Papel | null };
}

export async function exigirLancar() {
  const s = await sessao();
  if (s.papel !== "admin" && s.papel !== "operador") throw new Error("Sem permissão para lançar.");
  return s;
}

export async function exigirAdmin() {
  const s = await sessao();
  if (s.papel !== "admin") throw new Error("Apenas o administrador pode fazer isso.");
  return s;
}

/** Pode ver o cadastro patrimonial? (permissão à parte, marcada em Administração) */
export async function podeVerPatrimonio(supabase: Awaited<ReturnType<typeof supabaseServer>>) {
  const { data } = await supabase.rpc("pode_ver_patrimonio");
  return data === true;
}

/** Tela do patrimônio: quem não tem a permissão volta ao Painel. Só o administrador altera. */
export async function exigirVerPatrimonio() {
  const s = await sessao();
  if (!(await podeVerPatrimonio(s.supabase))) redirect("/");
  return { ...s, podeEditar: s.papel === "admin" };
}

export async function exigirEditarPatrimonio() {
  const s = await exigirVerPatrimonio();
  if (!s.podeEditar) throw new Error("Apenas o administrador pode alterar o patrimônio.");
  return s;
}

export const podeLancar = (p: Papel | null) => p === "admin" || p === "operador";
