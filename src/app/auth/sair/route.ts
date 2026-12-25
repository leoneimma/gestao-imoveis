import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";

// Encerra a sessão de quem entrou mas não está (ou deixou de estar) autorizado.
export async function GET(request: NextRequest) {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  const erro = new URL(request.url).searchParams.get("erro") === "nao_autorizado" ? "?erro=nao_autorizado" : "";
  return NextResponse.redirect(new URL(`/login${erro}`, request.url));
}
