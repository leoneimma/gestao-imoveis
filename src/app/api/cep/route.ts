import { NextResponse } from "next/server";
import { buscarCep, buscarCepPorEndereco } from "@/lib/apis-publicas";

// ?cep=98801000 -> endereço; ?uf=RS&cidade=Santo Ângelo&logradouro=Rua X -> lista de CEPs.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (q.get("logradouro")) {
    const lista = await buscarCepPorEndereco(q.get("uf") ?? "", q.get("cidade") ?? "", q.get("logradouro") ?? "");
    return NextResponse.json(lista);
  }
  const r = await buscarCep(q.get("cep") ?? "");
  return r ? NextResponse.json(r) : NextResponse.json({ erro: "CEP não encontrado" }, { status: 404 });
}
