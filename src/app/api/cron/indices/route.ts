import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { atualizarIndicesBCB } from "@/lib/indices-db";

// Executado diariamente pela Vercel (vercel.json). Protegido por CRON_SECRET.
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const d = new Date();
  d.setMonth(d.getMonth() - 18);
  const inicio = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  const resumo = await atualizarIndicesBCB(supabase, inicio);
  return NextResponse.json({ ok: true, resumo });
}
