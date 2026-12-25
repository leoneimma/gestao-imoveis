import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";

// Abre um documento anexado por um link temporário (5 minutos). O Storage confere a permissão.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await supabaseServer();
  const { data: a } = await supabase.from("anexo").select("caminho").eq("id", id).single();
  if (!a) return NextResponse.json({ erro: "Documento não encontrado." }, { status: 404 });
  const { data, error } = await supabase.storage.from("documentos").createSignedUrl(a.caminho, 300);
  if (error || !data) return NextResponse.json({ erro: "Não foi possível abrir o arquivo." }, { status: 403 });
  return NextResponse.redirect(data.signedUrl);
}
