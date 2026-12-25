import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";

// Abre o PDF assinado por um link temporário (5 minutos). O Storage confere a permissão do usuário.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await supabaseServer();
  const { data: c } = await supabase.from("contrato").select("arquivo_assinado").eq("id", id).single();
  if (!c?.arquivo_assinado) return NextResponse.json({ erro: "Contrato sem PDF assinado." }, { status: 404 });
  const { data, error } = await supabase.storage.from("contratos").createSignedUrl(c.arquivo_assinado, 300);
  if (error || !data) return NextResponse.json({ erro: "Não foi possível abrir o arquivo." }, { status: 403 });
  return NextResponse.redirect(data.signedUrl);
}
