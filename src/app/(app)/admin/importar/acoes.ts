"use server";
import { revalidatePath } from "next/cache";
import { exigirAdmin, podeVerPatrimonio } from "@/lib/auth";
import { lerConfigImportacao } from "@/lib/importar-config";
import { montarPlano } from "@/lib/importar-plano";
import { txt, bool } from "@/lib/form";

export type Resultado = { ok: boolean; mensagem: string; contagem?: Record<string, number>; avisos?: string[] };

// Ordem de carga (respeita as chaves estrangeiras). A exclusão usa a ordem inversa.
const ORDEM = ["pessoa", "proprietario", "imovel", "imovel_proprietario", "matricula_iptu", "iptu_anual", "unidade",
  "contrato", "contrato_unidade", "contrato_parte", "garantia", "contrato_valor",
  "lancamento", "pagamento", "pagamento_alocacao", "despesa", "reserva_temporada"] as const;
const CHAVE: Record<string, string> = {
  imovel_proprietario: "imovel_id", contrato_unidade: "contrato_id", pagamento_alocacao: "pagamento_id", despesa_rateio: "despesa_id",
};
const APAGAR = ["cobranca_envio", "documento_gerado", "encargo_atraso", "despesa_rateio", "reajuste", "contrato_evento", ...[...ORDEM].reverse()];

export async function importarPlanilha(_: Resultado | null, f: FormData): Promise<Resultado> {
  try {
    const { supabase } = await exigirAdmin();
    const arquivo = f.get("arquivo") as File | null;
    if (!arquivo || !arquivo.size) return { ok: false, mensagem: "Escolha o arquivo da planilha." };
    const configuracao = f.get("configuracao") as File | null;
    if (!configuracao || !configuracao.size) return { ok: false, mensagem: "Escolha também o arquivo de configuração (.json)." };
    const plano = await montarPlano(await arquivo.arrayBuffer(), lerConfigImportacao(await configuracao.text()), `${txt(f, "ate") ?? "2026-12"}-01`);
    const contagem = Object.fromEntries(Object.entries(plano.tabelas).map(([k, v]) => [k, v.length]));

    if (f.get("modo") !== "importar") {
      return { ok: true, mensagem: `Pré-visualização: nada foi gravado. ${plano.ignoradas} linhas do livro não geram lançamento (uso da família, sala/apt vazia, temporada sem receita).`, contagem, avisos: plano.avisos };
    }

    // Só os dados dos aluguéis são substituídos. Imóvel com matrícula ou titular, ou fora dos aluguéis, continua com o mesmo código.
    const { data: todos, error: e0 } = await supabase.from("imovel").select("id, nome, apelido, nos_alugueis, pat_registro(id), pat_titularidade(id), matricula_iptu(id)");
    if (e0) throw new Error(e0.message);
    const atuais = todos.filter((i) => i.nos_alugueis);
    const ficam = todos.filter((i) => !i.nos_alugueis || i.pat_registro.length || i.pat_titularidade.length);
    // Reconhece o imóvel pelo codinome ou, se mudou, pelo apelido: "Prédio 10" e "PREDIO10" são o mesmo.
    const chave = (x: unknown) => String(x).normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");
    let tabelas = plano.tabelas as Record<string, Record<string, unknown>[]>;
    const aproveitados: typeof todos = [];
    for (const novo of tabelas.imovel) {
      const antigo = ficam.find((i) => i.nome === novo.nome) ?? ficam.find((i) => i.apelido && chave(i.apelido) === chave(novo.apelido));
      if (!antigo) continue;
      aproveitados.push(antigo);
      tabelas = JSON.parse(JSON.stringify(tabelas).replaceAll(String(novo.id), antigo.id));
    }
    tabelas.imovel = tabelas.imovel.filter((n) => !aproveitados.some((i) => i.id === n.id));

    let religar = async () => {};
    if (atuais.length) {
      if (!bool(f, "substituir")) return { ok: false, mensagem: "Já existem dados no sistema. Marque “Apagar os dados atuais e importar de novo” para substituir.", contagem };
      if (!(await podeVerPatrimonio(supabase))) return { ok: false, mensagem: "Para substituir os dados é preciso a permissão “Vê o patrimônio”, porque os imóveis também guardam matrículas e titulares.", contagem };
      const trocados = [...atuais, ...aproveitados.filter((i) => !i.nos_alugueis)];
      const ids = trocados.map((i) => i.id as string);
      const alvo: Record<string, [string, string[]]> = {
        imovel: ["id", ids.filter((id) => !ficam.some((i) => i.id === id))],
        imovel_proprietario: ["imovel_id", ids], matricula_iptu: ["imovel_id", ids],
        iptu_anual: ["matricula_id", trocados.flatMap((i) => i.matricula_iptu.map((m) => m.id as string))],
      };
      const { data: vinculos, error: eV } = await supabase.from("pat_titular").select("id, pessoa:pessoa_id(id, nome, documento, data_obito, filiacao_1, filiacao_2)").not("pessoa_id", "is", null);
      if (eV) throw new Error(eV.message);
      // O titular que está na planilha é trocado pela pessoa nova; o que não está continua cadastrado.
      type Ligada = { id: string; nome: string; documento: string | null; data_obito: string | null; filiacao_1: string | null; filiacao_2: string | null };
      const ligados = vinculos.map((v) => {
        const antiga = v.pessoa as unknown as Ligada;
        return { titular: v.id as string, antiga, nova: tabelas.pessoa.find((p) => (antiga.documento && p.documento === antiga.documento) || chave(p.nome) === chave(antiga.nome)) };
      });
      const manter = ligados.filter((l) => !l.nova).map((l) => l.antiga.id);
      for (const l of ligados) for (const campo of ["data_obito", "filiacao_1", "filiacao_2"] as const) if (l.nova && l.antiga[campo]) l.nova[campo] = l.antiga[campo];
      for (const t of APAGAR) {
        const q = supabase.from(t).delete();
        const { error } = await (alvo[t] ? q.in(...alvo[t]) : t === "pessoa" && manter.length ? q.not("id", "in", `(${manter.join(",")})`) : q.not(CHAVE[t] ?? "id", "is", null));
        if (error) throw new Error(`Ao apagar ${t}: ${error.message}`);
      }
      // Apagar as pessoas soltou os titulares; refaz a ligação com a pessoa nova.
      religar = async () => {
        for (const l of ligados) {
          if (!l.nova) continue;
          const { error } = await supabase.from("pat_titular").update({ pessoa_id: l.nova.id }).eq("id", l.titular);
          if (error) plano.avisos.push(`O titular ${l.antiga.nome}, do patrimônio, ficou sem a ligação com a tela Pessoas.`);
        }
      };
    }
    const entram = aproveitados.filter((i) => !i.nos_alugueis).map((i) => i.id as string);
    if (entram.length) {
      const { error } = await supabase.from("imovel").update({ nos_alugueis: true }).in("id", entram);
      if (error) throw new Error(`Ao gravar imovel: ${error.message}`);
    }
    for (const t of ORDEM) {
      const rows = tabelas[t];
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await supabase.from(t).insert(rows.slice(i, i + 500), { defaultToNull: false });
        if (error) throw new Error(`Ao gravar ${t}: ${error.message}`);
      }
    }
    await religar();
    revalidatePath("/", "layout");
    return { ok: true, mensagem: "Importação concluída.", contagem, avisos: plano.avisos };
  } catch (e) {
    return { ok: false, mensagem: (e as Error).message };
  }
}
