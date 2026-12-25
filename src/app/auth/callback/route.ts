import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const falha = url.searchParams.get("error_description") ?? url.searchParams.get("error");
  if (falha) {
    const tipo = /database error|nao_autorizado/i.test(falha) ? "nao_autorizado" : "1";
    return NextResponse.redirect(new URL(`/login?erro=${tipo}`, url.origin));
  }
  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL("/login?erro=1", url.origin));
    const { data: papel } = await supabase.rpc("papel_atual");
    if (!papel) {
      await supabase.auth.signOut();
      return NextResponse.redirect(new URL("/login?erro=nao_autorizado", url.origin));
    }
  }
  return NextResponse.redirect(new URL("/", url.origin));
}
