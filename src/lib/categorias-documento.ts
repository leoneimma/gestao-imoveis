// Categorias dos documentos anexados, por tipo de ficha.

export type EntidadeDoc = "pessoa" | "contrato";

export const CATEGORIAS: Record<EntidadeDoc, { valor: string; nome: string }[]> = {
  pessoa: [
    { valor: "identidade", nome: "Identidade (RG / CNH)" },
    { valor: "cpf", nome: "CPF" },
    { valor: "comprovante_residencia", nome: "Comprovante de residência" },
    { valor: "comprovante_renda", nome: "Comprovante de renda" },
    { valor: "certidao", nome: "Certidão (casamento, nascimento, negativa)" },
    { valor: "contrato_social", nome: "Contrato social / alteração" },
    { valor: "cartao_cnpj", nome: "Cartão CNPJ" },
    { valor: "procuracao", nome: "Procuração" },
    { valor: "outro", nome: "Outro" },
  ],
  contrato: [
    { valor: "contrato_assinado", nome: "Contrato assinado" },
    { valor: "aditivo", nome: "Aditivo" },
    { valor: "vistoria_entrada", nome: "Vistoria de entrada" },
    { valor: "vistoria_saida", nome: "Vistoria de saída" },
    { valor: "garantia", nome: "Garantia (seguro fiança, caução)" },
    { valor: "notificacao", nome: "Notificação" },
    { valor: "recibo", nome: "Recibo / comprovante" },
    { valor: "distrato", nome: "Distrato / termo de entrega" },
    { valor: "outro", nome: "Outro" },
  ],
};

export const nomeCategoria = (entidade: EntidadeDoc, valor: string) =>
  CATEGORIAS[entidade].find((c) => c.valor === valor)?.nome ?? valor;

export const TIPOS_ACEITOS = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
export const LIMITE_BYTES = 20 * 1024 * 1024;
