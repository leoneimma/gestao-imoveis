// Dados particulares que a importação da planilha precisa: proprietários, salas e condições dos contratos.
// Ficam num arquivo .json guardado com o dono do sistema e enviado na tela de importação. O repositório
// é público: nunca coloque esse arquivo aqui.
import { z } from "zod";

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "use a data no formato AAAA-MM-DD");
const texto = z.string().trim().min(1);

const locacao = z.object({
  chave: texto,                       // "Sala X|LOCATÁRIO", como no livro
  codigo: texto,
  salas: z.array(texto).min(1),
  locador: texto,                     // chave de um proprietário
  beneficiario: texto.optional(),     // idem; sem ele, vale o locador
  status: z.enum(["ativo", "em_desocupacao", "encerrado"]),
  inicio: data, prazo: z.number().int().positive(), fim: data.optional(),
  dia: z.number().int().min(1).max(31).optional(),
  indices: z.array(texto), criterio: z.enum(["maior", "media", "unico"]),
  mesBase: z.number().int().min(1).max(12).optional(),
  imobiliaria: z.boolean().optional(), taxaAdm: z.number().optional(), caucao: z.number().optional(),
  locatarios: z.array(texto).min(1),  // nomes na aba Locatarios
});

const esquema = z.object({
  imovel: z.object({
    nome: texto, tipo: texto, cep: texto, logradouro: texto, numero: texto, bairro: texto, municipio_nome: texto, uf: texto,
  }),
  // "apelido" é o trecho que identifica a pessoa na coluna de quem pagou a despesa.
  proprietarios: z.array(z.object({ chave: texto, nome: texto, percentual: z.number().positive().max(100).optional(), apelido: texto.optional() })).min(1),
  imobiliaria: z.object({ nome: texto, apelido: texto.optional(), observacao: texto.optional() }).optional(),
  salas: z.array(z.object({ codigo: texto, situacao: z.enum(["alugada", "vaga", "uso_proprietario", "temporada"]), usuario: texto.optional() })).min(1),
  ignorar_locatarios: z.array(texto).default([]),
  ignorar_salas_sem_locatario: z.array(texto).default([]),
  locacoes: z.array(locacao).min(1),
}).superRefine((c, ctx) => {
  const erro = (message: string) => ctx.addIssue({ code: "custom", message });
  const donos = new Set(c.proprietarios.map((p) => p.chave)), salas = new Set(c.salas.map((s) => s.codigo));
  for (const s of c.salas) {
    if (s.usuario && !donos.has(s.usuario)) erro(`A sala ${s.codigo} cita um proprietário que não está na lista: ${s.usuario}.`);
    if (s.situacao === "uso_proprietario" && !s.usuario) erro(`Falta dizer quem usa a sala ${s.codigo}.`);
  }
  for (const l of c.locacoes) {
    for (const k of [l.locador, l.beneficiario]) if (k && !donos.has(k)) erro(`O contrato ${l.codigo} cita um proprietário que não está na lista: ${k}.`);
    for (const s of l.salas) if (!salas.has(s)) erro(`O contrato ${l.codigo} cita uma sala que não está na lista: ${s}.`);
    if (l.imobiliaria && !c.imobiliaria) erro(`O contrato ${l.codigo} usa imobiliária, mas ela não está no arquivo.`);
  }
});

export type ConfigImportacao = z.infer<typeof esquema>;
export type Locacao = z.infer<typeof locacao>;

/** Lê e confere o arquivo de configuração. Lança um erro em português quando algo está errado. */
export function lerConfigImportacao(conteudo: string): ConfigImportacao {
  let bruto: unknown;
  try { bruto = JSON.parse(conteudo.replace(/^\uFEFF/, "")); } catch { throw new Error("O arquivo de configuração não é um .json válido."); }
  const r = esquema.safeParse(bruto);
  if (r.success) return r.data;
  const itens = r.error.issues.slice(0, 5).map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message));
  throw new Error(`O arquivo de configuração tem problemas. ${itens.join(" ")}`);
}
