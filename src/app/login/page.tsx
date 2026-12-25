"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

const NAO_AUTORIZADO = "Este e-mail não está autorizado a usar o sistema. Fale com o administrador.";
const ehBloqueio = (m: string) => /database error|nao_autorizado|signups not allowed/i.test(m);

export default function Login() {
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [etapa, setEtapa] = useState<"email" | "codigo">("email");
  const [msg, setMsg] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [mostrarEmail, setMostrarEmail] = useState(false);
  const supabase = supabaseBrowser();

  useEffect(() => {
    const erro = new URLSearchParams(window.location.search).get("erro");
    if (erro === "nao_autorizado") setMsg(NAO_AUTORIZADO);
    else if (erro) setMsg("Não foi possível entrar. Tente de novo.");
  }, []);

  async function entrarGoogle() {
    setCarregando(true);
    setMsg(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: "select_account" } },
    });
    if (error) {
      setCarregando(false);
      setMsg(error.message.includes("not enabled") ? "O login com Google ainda não foi ativado." : error.message);
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    setMsg(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setCarregando(false);
    if (error) return setMsg(ehBloqueio(error.message) ? NAO_AUTORIZADO : error.message);
    setEtapa("codigo");
    setMsg("Enviamos um código para o seu e-mail. Digite-o abaixo (ou clique no link do e-mail).");
  }

  async function verificar(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: codigo.trim(), type: "email" });
    setCarregando(false);
    if (error) return setMsg("Código inválido ou expirado.");
    window.location.href = "/";
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 p-4">
      <div className="card w-full max-w-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-sky-500 text-lg font-bold text-white">MI</div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Meus Imóveis</h1>
          </div>
        </div>
        <button type="button" onClick={entrarGoogle} disabled={carregando}
          className="flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-medium text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-60">
          <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/>
          </svg>
          Entrar com Google
        </button>
        {!mostrarEmail ? (
          <button type="button" className="link mt-4 w-full text-center text-sm" onClick={() => setMostrarEmail(true)}>
            Prefiro entrar com código por e-mail
          </button>
        ) : (
          <div className="mt-5 border-t border-slate-200 pt-4">
            <p className="mb-3 text-sm text-slate-500">Entrar com código enviado por e-mail.</p>
            {etapa === "email" ? (
              <form onSubmit={enviar} className="flex flex-col gap-3">
                <input className="input" type="email" required placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                <button className="btn-sec justify-center" disabled={carregando}>{carregando ? "Enviando..." : "Receber código"}</button>
              </form>
            ) : (
              <form onSubmit={verificar} className="flex flex-col gap-3">
                <input className="input tracking-widest" inputMode="numeric" autoComplete="one-time-code" placeholder="Código" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
                <button className="btn justify-center" disabled={carregando}>Entrar</button>
                <button type="button" className="link text-sm" onClick={() => setEtapa("email")}>Usar outro e-mail</button>
              </form>
            )}
          </div>
        )}
        {msg && <p className="mt-3 text-sm text-slate-600">{msg}</p>}
      </div>
    </div>
  );
}
