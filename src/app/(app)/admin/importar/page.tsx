import { exigirAdmin } from "@/lib/auth";
import { Titulo, Aviso } from "@/components/ui";
import { FormImportar } from "./FormImportar";

export default async function Importar() {
  await exigirAdmin();
  return (
    <div>
      <Titulo>Importar planilha antiga</Titulo>
      <Aviso>
        Precisa de dois arquivos: a planilha e o arquivo de configuração (.json) guardado na pasta de trabalho.
        Carrega o livro de locações para o sistema: imóvel, salas/apts, inscrições de IPTU, locatários, contratos (ativos e encerrados),
        valores com vigência, lançamentos até o mês escolhido, pagamentos e despesas do condomínio. Os meses seguintes são gerados
        pelo próprio sistema em Lançamentos. Use “Pré-visualizar” primeiro: nada é gravado.
      </Aviso>
      <FormImportar />
    </div>
  );
}
