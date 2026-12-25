import { NextResponse } from "next/server";
import { buscarCnpj } from "@/lib/apis-publicas";

export async function GET(req: Request) {
  const cnpj = new URL(req.url).searchParams.get("cnpj") ?? "";
  const r = await buscarCnpj(cnpj);
  return r ? NextResponse.json(r) : NextResponse.json({ erro: "CNPJ não encontrado" }, { status: 404 });
}
