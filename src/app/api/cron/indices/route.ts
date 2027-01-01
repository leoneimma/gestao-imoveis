import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { autorizado, buscaCompleta, variaveisFaltando } from "@/lib/cron";
import { atualizarIndicesBCB } from "@/lib/indices-db";

// Executado diariamente pela Vercel (vercel.json). Protegido por CRON_SECRET.
// Falhas respondem com código de erro e vão para os registros (Logs) da Vercel.
export async function GET(req: Request) {
  const faltando = variaveisFaltando(process.env);
  if (faltando.length) console.error(`Busca dos índices parada: falta cadastrar na Vercel ${faltando.join(", ")}`);
  if (!autorizado(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  if (faltando.length) return NextResponse.json({ ok: false, erro: "configuração incompleta", faltando }, { status: 500 });
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const d = new Date();
  d.setMonth(d.getMonth() - 18);
  const inicio = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  const resumo = await atualizarIndicesBCB(supabase, inicio);
  const ok = buscaCompleta(resumo);
  if (!ok) console.error("Busca dos índices com falha:", JSON.stringify(resumo));
  return NextResponse.json({ ok, resumo }, { status: ok ? 200 : 500 });
}
