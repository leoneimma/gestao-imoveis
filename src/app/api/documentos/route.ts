import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { preencherModelo, gerarDocx } from "@/lib/documento";

export async function POST(req: Request) {
  const supabase = await supabaseServer();
  const { data: papel } = await supabase.rpc("papel_atual");
  if (papel !== "admin" && papel !== "operador") return NextResponse.json({ erro: "Sem permissão" }, { status: 403 });

  const form = await req.formData();
  const modeloId = String(form.get("modelo_id"));
  const contratoId = (form.get("contrato_id") as string) || null;
  const { data: modelo } = await supabase.from("modelo_documento").select("nome, conteudo").eq("id", modeloId).single();
  if (!modelo) return NextResponse.json({ erro: "Modelo não encontrado" }, { status: 404 });

  const vars: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (k.startsWith("v_")) vars[k.slice(2)] = String(v);
  // Concordância de gênero: cada g_<campo> traz "masculino|feminino" e o seletor genero_<grupo> decide.
  const generos = [...form.entries()].filter(([k]) => k.startsWith("genero_"));
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("g_")) continue;
    const campo = k.slice(2);
    const formas = String(v).split("|");
    const grupo = campo.startsWith("fiador") ? "fiador" : "locatario";
    const escolha = generos.find(([g]) => g.includes(grupo))?.[1] ?? "m";
    const i = ["m", "f", "mp", "fp"].indexOf(String(escolha));
    vars[campo] = formas[i >= 0 && formas[i] ? i : 0];
  }
  const { texto } = preencherModelo(modelo.conteudo, vars);
  const buf = await gerarDocx(texto);
  await supabase.from("documento_gerado").insert({ modelo_id: modeloId, contrato_id: contratoId, dados: vars });

  const nome = `${modelo.nome} - sala ${vars.sala ?? ""} - ${new Date().toISOString().slice(0, 10)}.docx`.replace(/[\\/:*?"<>|]/g, "-");
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nome)}`,
    },
  });
}
