import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";

// Abre o PDF de um registro por um link temporário (5 minutos). O banco e o Storage conferem a permissão "ver patrimônio".
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await supabaseServer();
  const { data: a } = await supabase.from("pat_arquivo").select("caminho").eq("id", id).maybeSingle();
  if (!a?.caminho) return NextResponse.json({ erro: "Arquivo não encontrado." }, { status: 404 });
  const { data, error } = await supabase.storage.from("patrimonio").createSignedUrl(a.caminho, 300);
  if (error || !data) return NextResponse.json({ erro: "Não foi possível abrir o arquivo." }, { status: 403 });
  return NextResponse.redirect(data.signedUrl);
}
