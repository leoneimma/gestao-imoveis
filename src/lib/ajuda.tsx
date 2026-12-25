// Conteúdo do manual. Usado na página Ajuda e no painel de ajuda de cada tela.
import type { ReactNode } from "react";

export type SecaoAjuda = { id: string; titulo: string; resumo: string; corpo: ReactNode };

const Passos = ({ children }: { children: ReactNode }) => <ol className="ml-5 list-decimal space-y-1.5">{children}</ol>;
const Lista = ({ children }: { children: ReactNode }) => <ul className="ml-5 list-disc space-y-1.5">{children}</ul>;
const Dica = ({ children }: { children: ReactNode }) => (
  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900"><b>Dica:</b> {children}</div>
);
const B = ({ children }: { children: ReactNode }) => <b className="font-semibold text-slate-900">{children}</b>;

export const SECOES: SecaoAjuda[] = [
  {
    id: "inicio",
    titulo: "Primeiros passos",
    resumo: "Como entrar, o que cada perfil pode fazer e como o sistema está organizado.",
    corpo: (
      <>
        <p>Para entrar, toque em <B>Entrar com Google</B> e escolha a sua conta Google (a do e-mail autorizado). Se preferir, use “Prefiro entrar com código por e-mail”: você recebe um código de 6 dígitos. Não há senha do sistema.</p>
        <p>No celular, abra o endereço no navegador e use “Adicionar à tela inicial” (Chrome no Android: menu ⋮; Safari no iPhone: botão compartilhar). O sistema passa a abrir como um aplicativo.</p>
        <p>O menu à esquerda está dividido em áreas, cada uma com uma cor:</p>
        <Lista>
          <li><B>Dia a dia</B> (azul): Painel, Lançamentos e Cobranças. É onde se trabalha todo mês.</li>
          <li><B>Contratos</B> (verde): contratos, reajustes e geração de documentos.</li>
          <li><B>Financeiro</B> (laranja): despesas de cada imóvel, temporada e relatórios.</li>
          <li><B>Patrimônio</B> (rosa): todos os imóveis, com matrículas, titulares, certidões e PDFs. Só para quem tem permissão.</li>
          <li><B>Cadastros</B> (azul claro): imóveis e salas/apts, pessoas e índices.</li>
          <li><B>Sistema</B> (cinza): esta ajuda e a Administração.</li>
        </Lista>
        <p>Logo abaixo do nome do sistema fica a escolha do <B>imóvel</B>. Escolhido um, o painel, os lançamentos, os contratos e o IPTU passam a mostrar só ele, e a escolha fica guardada neste aparelho até você trocar ou voltar para “Todos os imóveis”. No celular, o nome do imóvel escolhido aparece na barra de cima.</p>
        <p>Em qualquer tela, o botão <B>Como usar</B> no alto, ou a tecla <B>F1</B>, abre a ajuda daquela tela sem sair dela.</p>
      </>
    ),
  },
  {
    id: "perfis",
    titulo: "Perfis de acesso",
    resumo: "Quem pode ver, lançar e administrar.",
    corpo: (
      <>
        <Lista>
          <li><B>Administrador:</B> faz tudo, inclusive autorizar usuários, mudar configurações, excluir registros e importar planilhas.</li>
          <li><B>Operador:</B> cadastra e altera contratos, lança pagamentos e despesas, calcula reajustes e gera documentos e cobranças. Não exclui nem administra.</li>
          <li><B>Somente leitura:</B> vê todas as telas e relatórios, sem alterar nada.</li>
        </Lista>
        <p>Um e-mail só entra se estiver autorizado em Administração › Usuários autorizados.</p>
        <p>A permissão <B>Vê o patrimônio</B> é separada do perfil. Sem ela, a pessoa vê só os imóveis liberados para toda a equipe, sem matrículas, titulares nem CPF. Com ela, vê tudo, mas só o administrador altera o patrimônio.</p>
      </>
    ),
  },
  {
    id: "rotina",
    titulo: "Rotina mensal",
    resumo: "O passo a passo de todo mês, do lançamento à cobrança.",
    corpo: (
      <>
        <Passos>
          <li>No início do mês, abra <B>Lançamentos</B> e clique em <B>Gerar lançamentos</B> do mês. O sistema cria aluguel, condomínio e IPTU de cada contrato ativo e o rateio das salas/apts de uso da proprietária. Se o mês já foi gerado, nada é duplicado.</li>
          <li>Abra <B>Reajustes</B> e veja se algum contrato faz aniversário. Se fizer, confira o cálculo e clique em <B>Aplicar</B>.</li>
          <li>À medida que os pagamentos chegam, registre-os em <B>Lançamentos › Registrar pagamento</B>.</li>
          <li>Depois do vencimento, use <B>Cobranças</B> para mandar a mensagem por WhatsApp ou e-mail a quem ainda deve.</li>
          <li>Lance as contas do prédio em <B>Despesas</B> (elevador, limpeza, água, luz, obras).</li>
          <li>No fim do ano, use <B>Relatórios</B> para ver os rendimentos de cada beneficiário, para o Imposto de Renda.</li>
        </Passos>
        <Dica>O índice do mês é atualizado sozinho todos os dias pelo Banco Central. O IVAR não tem fonte automática: digite-o em Índices.</Dica>
      </>
    ),
  },
  {
    id: "painel",
    titulo: "Painel",
    resumo: "O resumo financeiro, com filtros por período, sala/apt e conta.",
    corpo: (
      <>
        <p>No alto ficam os <B>filtros</B>: período (de/até, pela competência), <B>sala/apt</B> e <B>conta</B> (aluguel, condomínio, IPTU etc.). Clique em <B>Filtrar</B>, ou use os períodos rápidos (último mês, 3 meses, 12 meses, este ano). Sem filtro, o painel mostra o mês anterior, que é o que está sendo cobrado agora. “Limpar” volta ao padrão.</p>
        <p>Os quatro cartões mostram, para o período e o filtro escolhidos: o total <B>devido</B>, quanto já foi <B>recebido</B> e o que ainda está <B>em aberto</B>. O quarto cartão, <B>vencido em aberto</B>, soma todas as dívidas vencidas de qualquer mês, respeitando só os filtros de sala/apt e conta.</p>
        <p>As tabelas <B>Por conta</B> e <B>Por sala/apt</B> detalham o período: devido, recebido, em aberto e a porcentagem recebida.</p>
        <p>Mais abaixo aparecem a lista de atrasos (com os mesmos filtros de sala/apt e conta), os contratos com reajuste nos próximos três meses e a situação das salas/apts.</p>
        <p>Os botões no alto levam direto para registrar um pagamento ou cobrar.</p>
      </>
    ),
  },
  {
    id: "lancamentos",
    titulo: "Lançamentos e pagamentos",
    resumo: "O que cada sala/apt deve por mês e como registrar o que foi pago.",
    corpo: (
      <>
        <p>Um <B>lançamento</B> é um valor devido: por exemplo, o aluguel de uma sala em dezembro. Cada lançamento tem competência (o mês a que se refere), vencimento, valor e situação: <i>aberto</i>, <i>parcial</i>, <i>pago</i>, <i>rateio</i>, <i>isento</i> ou <i>cancelado</i>.</p>
        <p>Quando um contrato abrange mais de uma sala/apt (como duas salas vizinhas), o aluguel, o condomínio e o IPTU de cada mês são divididos pela área de cada uma, e aparecem em linhas separadas. A cobrança enviada ao locatário mostra cada conta somada.</p>
        <p>Os filtros no alto da tela escolhem mês, sala/apt, contrato e situação. Em <B>Sala/apt</B> e <B>Contrato</B> dá para marcar vários de uma vez; sem nenhum marcado, aparecem todos. O <B>imóvel</B> é escolhido no menu lateral, logo abaixo do nome do sistema, e vale para todas as telas.</p>
        <p><B>Para gerar o mês:</B> escolha a competência e clique em Gerar lançamentos. Os valores vêm da tabela de valores de cada contrato.</p>
        <p><B>Para registrar um pagamento:</B></p>
        <Passos>
          <li>Marque a caixinha dos lançamentos que foram pagos (pode marcar vários de uma vez, por exemplo aluguel, condomínio e IPTU do mesmo mês).</li>
          <li>No quadro <B>Registrar pagamento dos marcados</B>, informe data, valor recebido, meio (PIX, TED, depósito, repasse da imobiliária) e a conta de destino. Clique em <B>Registrar pagamento</B>.</li>
          <li>O valor é distribuído entre os marcados, do vencimento mais antigo para o mais novo. Se for menor que o total, o último fica <i>parcial</i>.</li>
          <li>Se o dinheiro veio pela <B>imobiliária</B>, informe o valor bruto e a <B>taxa retida</B>. O sistema dá baixa no valor cheio e lança a taxa como despesa de administração.</li>
        </Passos>
        <p><B>Lançamento avulso:</B> para cobranças fora da rotina, como caução, benfeitoria, multa ou ressarcimento.</p>
        <Dica>As salas/apts usadas por um proprietário aparecem como <i>rateio</i>: é a parte do condomínio e do IPTU que cabe a quem usa. Não são cobradas de terceiros.</Dica>
      </>
    ),
  },
  {
    id: "cobrancas",
    titulo: "Cobranças",
    resumo: "Mensagens prontas para quem está em aberto.",
    corpo: (
      <>
        <p>A tela agrupa, por imóvel e por contrato, tudo o que venceu até a data escolhida e monta a mensagem com os valores, o mês e a chave PIX. Com um imóvel escolhido no menu lateral, aparecem só os contratos dele.</p>
        <p>Cada mensagem sai com o <B>nome e a chave PIX do beneficiário</B> do contrato, cadastrados em Administração › Cobrança por beneficiário. Abaixo dos valores de cada contrato aparece quem assina e qual PIX vai na mensagem.</p>
        <Lista>
          <li><B>Abrir no WhatsApp</B> abre o WhatsApp (no computador ou no celular) com a mensagem pronta. É só enviar.</li>
          <li><B>Abrir e-mail</B> abre o seu programa de e-mail com assunto e texto preenchidos.</li>
          <li>Os botões de <B>envio automático</B> só funcionam quando houver conta de WhatsApp Business ou serviço de e-mail configurado em Administração.</li>
          <li><B>Enviar para:</B> escolha entre o locatário principal (ou o contato de cobrança, se houver) e <B>todos os locatários</B> do contrato. Com “todos”, aparece um conjunto de botões para cada pessoa, com a mensagem no nome dela.</li>
        </Lista>
        <p>O texto das mensagens pode ser alterado em Administração › Modelos de mensagem.</p>
      </>
    ),
  },
  {
    id: "contratos",
    titulo: "Contratos",
    resumo: "Cadastrar, consultar e alterar locações.",
    corpo: (
      <>
        <p><B>Para cadastrar:</B> clique em Novo contrato e preencha salas/apts, locatários (use “+ Adicionar locatário” e marque o principal), locador, quem recebe (beneficiário), início, prazo, dia de vencimento, índices de reajuste e valores iniciais.</p>
        <p>Dentro de um contrato você vê e altera:</p>
        <Lista>
          <li><B>Documentos do contrato:</B> no alto da tela, escolha a categoria (contrato assinado, aditivo, vistoria, garantia, notificação…) e clique em “Enviar arquivo ou foto”. Fica numa área privada; clique no nome para abrir.</li>
          <li><B>Partes:</B> locatários (pode haver vários; um é o <B>principal</B>), fiadores, contato de cobrança e testemunhas.</li>
          <li><B>Valores e vigências:</B> cada valor (aluguel, condomínio, IPTU) vale a partir de uma data. Ao registrar um novo valor, o anterior é encerrado sozinho. Assim o histórico fica preservado.</li>
          <li><B>Garantias:</B> caução, fiança ou seguro.</li>
          <li><B>Eventos e reajustes:</B> o histórico do contrato.</li>
        </Lista>
        <p><B>Locador e beneficiário:</B> o locador é quem assina o contrato. O beneficiário é quem recebe e declara o aluguel. Podem ser pessoas diferentes: um proprietário assina e outro recebe e declara.</p>
      </>
    ),
  },
  {
    id: "reajustes",
    titulo: "Reajustes",
    resumo: "Como o sistema calcula e aplica o reajuste anual.",
    corpo: (
      <>
        <p>O reajuste usa o acumulado dos <B>12 meses anteriores</B> ao mês-base de cada índice do contrato. Quando há mais de um índice, vale o critério do contrato: <i>média</i>, <i>maior</i> ou <i>único</i>. Se o índice for negativo, o aluguel não é reduzido.</p>
        <Passos>
          <li>A tela lista os contratos com reajuste pendente, com o nome do imóvel, e mostra o cálculo de cada índice. Com um imóvel escolhido no menu lateral, só aparecem os contratos dele.</li>
          <li>Se faltar algum índice (por exemplo o IVAR), aparece um aviso. Digite o valor em Índices.</li>
          <li>Clique em <B>Aplicar</B> para gravar o novo aluguel a partir da data escolhida, em <B>Comunicado</B> para gerar a notificação ao locatário antes de aplicar, ou em <B>Dispensar</B> se não for reajustar.</li>
        </Passos>
        <p>Reajustes atrasados são calculados em cadeia: um ano sobre o outro.</p>
      </>
    ),
  },
  {
    id: "documentos",
    titulo: "Documentos",
    resumo: "Gerar contrato e notificações em Word.",
    corpo: (
      <>
        <Passos>
          <li>Escolha o <B>modelo</B> (Contrato de locação comercial, Notificação de reajuste…) e o <B>contrato</B>.</li>
          <li>Clique em <B>Carregar dados</B>. O sistema preenche nomes, documentos, endereço, valores por extenso, índices e datas.</li>
          <li>Confira e ajuste os campos e clique em <B>Gerar arquivo Word</B>.</li>
          <li>Se o contrato tiver mais de um locatário, todos são qualificados e o texto usa o plural (OS LOCATÁRIOS). Confira os verbos do modelo, que podem precisar de ajuste.</li>
        </Passos>
        <p>O administrador pode editar os modelos em <B>Editar modelos</B>. Os campos aparecem entre chaves duplas, por exemplo {"{{locatario_nome}}"}.</p>
      </>
    ),
  },
  {
    id: "despesas",
    titulo: "Despesas e rateio",
    resumo: "Gastos de cada imóvel e divisão entre as salas/apts ou os proprietários.",
    corpo: (
      <>
        <p>Toda despesa pertence a um <B>imóvel</B>. Escolha o imóvel no menu lateral: a tela passa a mostrar só as despesas dele, e o formulário <B>Nova despesa</B> oferece apenas as salas/apts e os proprietários daquele imóvel. Com “Todos os imóveis”, a lista vem agrupada por prédio, com o total de cada um.</p>
        <p>Lance cada gasto com data, classe (elevador, limpeza, água, energia, IPTU, manutenção…), valor, fornecedor e quem pagou: um dos proprietários do imóvel ou, se outra pessoa adiantou o gasto (por exemplo, a administradora), o nome dela em “Outros (a reembolsar)”. Se o gasto for de uma sala/apt só, escolha a sala/apt; senão, deixe “Todo o imóvel”.</p>
        <p>Há três formas de <B>rateio</B>:</p>
        <Lista>
          <li><B>Sem rateio</B>: o gasto fica no imóvel ou na sala/apt escolhida.</li>
          <li><B>Por área entre as salas/apts</B>: divide pela área de cada sala/apt, entre todas as salas/apts do imóvel ou só as marcadas. Salas/apts sem área cadastrada ficam de fora.</li>
          <li><B>Entre os proprietários</B>: divide pelo percentual de cada proprietário do imóvel (por exemplo, 60% e 40%).</li>
        </Lista>
        <p>As partes sempre somam exatamente o valor da despesa. Com um imóvel escolhido, o quadro <B>Acerto entre proprietários</B> mostra, no ano, quanto cabia a cada um nas despesas rateadas entre eles, quanto cada um pagou e quem tem a receber ou a pagar.</p>
        <p>A taxa de administração da imobiliária é lançada aqui sozinha quando se registra um pagamento com taxa retida.</p>
      </>
    ),
  },
  {
    id: "iptu",
    titulo: "IPTU e rateio",
    resumo: "Valor do IPTU do ano, parte de cada sala/apt e acerto entre os proprietários.",
    corpo: (
      <>
        <p>A partir de 2027, o IPTU do prédio é a soma dos carnês do ano. O total é dividido entre as salas/apts pela área de cada uma. A área comum (corredores, escada) entra na mesma proporção.</p>
        <Lista>
          <li><B>Sala/apt alugada:</B> a parte vai para o contrato do inquilino, em 12 parcelas mensais. Se o contrato tiver mais de uma sala/apt, cada parcela é dividida entre elas pela área.</li>
          <li><B>Sala/apt de uso do proprietário</B>: a parte fica com quem usa.</li>
          <li><B>Sala/apt vaga ou de temporada:</B> a parte é dividida entre os proprietários, pelo percentual de cada um.</li>
        </Lista>
        <p>Enquanto o carnê do ano não sai, o sistema usa o último IPTU lançado como estimativa. Quando o carnê sair:</p>
        <Passos>
          <li>Abra <B>IPTU e rateio</B> e escolha o ano.</li>
          <li>Em <B>Carnês do ano</B>, digite o valor de cada inscrição e clique em <B>Salvar carnês e atualizar o rateio</B>.</li>
          <li>O sistema troca o IPTU dos contratos e dos lançamentos ainda não pagos. Se algum mês já foi pago com o valor antigo, a diferença entra num lançamento separado, por sala/apt.</li>
        </Passos>
        <p>No <B>Acerto entre proprietários</B>, registre quem pagou o carnê e quanto. O sistema compara o que cada um pagou e recebeu dos inquilinos com o que cabe a cada um, e mostra o saldo. Quando o saldo for pago, registre a quitação.</p>
        <Dica>Se uma sala/apt for alugada ou desocupada durante o ano, clique em <B>Recalcular rateio</B> para atualizar.</Dica>
      </>
    ),
  },
  {
    id: "temporada",
    titulo: "Temporada",
    resumo: "Reservas por diária.",
    corpo: (
      <p>Aparecem as salas/apts marcadas com a situação “temporada”, do imóvel escolhido no menu lateral (ou de todas, com o nome do prédio antes da sala/apt). Cada reserva tem plataforma (Airbnb, direto…), hóspede, check-in, check-out, valor bruto, taxas da plataforma e data de recebimento. Os valores entram nos rendimentos do proprietário que usa a sala/apt.</p>
    ),
  },
  {
    id: "relatorios",
    titulo: "Relatórios",
    resumo: "Rendimentos para o IR e inadimplência.",
    corpo: (
      <Lista>
        <li><B>Rendimentos por beneficiário:</B> soma, mês a mês, o que cada um recebeu (data do recebimento), já separando a taxa da imobiliária. Serve para o carnê-leão e a declaração anual.</li>
        <li><B>Em atraso por contrato:</B> quanto cada contrato deve e desde quando.</li>
        <li><B>Imóvel:</B> com “Todos os imóveis” no menu lateral, os rendimentos somam todos os prédios (é o que vale para o carnê-leão) e há o total de aluguel recebido de cada prédio. Com um imóvel escolhido, tudo mostra só ele.</li>
      </Lista>
    ),
  },
  {
    id: "patrimonio",
    titulo: "Patrimônio",
    resumo: "Todos os imóveis, com matrículas, titulares, certidões e PDFs.",
    corpo: (
      <>
        <p>Mostra todos os imóveis, alugados ou não. O cadastro é o mesmo da tela <B>Imóveis e salas/apts</B>: o codinome, o apelido e o endereço mudam nas duas. Na ficha, em <B>Editar dados do imóvel</B>, o campo <B>Quem vê este imóvel</B> define se ele aparece para toda a equipe ou só para quem vê o patrimônio. Imóvel com salas/apts aparece sempre para toda a equipe. A área só aparece para quem tem a permissão <B>Vê o patrimônio</B>, em Administração, e só o administrador altera.</p>
        <p><B>Enviar os PDFs:</B></p>
        <Passos>
          <li>Em Patrimônio, clique em <B>Enviar PDFs</B> e arraste todos os arquivos de uma vez.</li>
          <li>O sistema liga cada um ao registro pelo número no nome do arquivo (por exemplo, “Mat 12.345”). Se não reconhecer, escolha o registro na lista.</li>
          <li>Clique em <B>Enviar</B> e mantenha a página aberta até terminar. O texto das páginas entra na pesquisa.</li>
        </Passos>
        <p><B>Conferir os atos:</B> abra o registro e clique num ato (R-1, AV-2…). O PDF abre ao lado, na página do ato. Corrija o que for preciso e use <B>Salvar e marcar como conferido</B>; o sistema passa ao próximo. Se alterar um ato já conferido sem marcar de novo, ele volta a ficar “a conferir”.</p>
        <Lista>
          <li><B>Ônus:</B> marque nos atos que gravam o imóvel (hipoteca, penhora, usufruto) e informe o ato que o cancelou. Sem cancelamento, ele aparece como ônus em aberto.</li>
          <li><B>Titulares:</B> escreva a fração como 1/3 ou 33,5. As frações precisam somar 100%. Quando o registro não traz a divisão, marque “divisão presumida”. Todo titular fica ligado à tela <B>Pessoas</B>: ao escrever o nome de um novo, o sistema usa a pessoa com o mesmo CPF ou o mesmo nome completo e, se não houver, cadastra.</li>
          <li><B>Titular que faleceu:</B> o administrador clica no nome do titular e, no fim do cadastro da pessoa, em <B>Registrar óbito</B>. A lista do patrimônio mostra “óbito em” com a data, ao lado do nome, e a ficha do imóvel traz um aviso. Depois que o inventário constar da matrícula, informe em <B>Até</B> a data de fim desse titular e acrescente os novos.</li>
          <li><B>Certidões:</B> guarde a data de emissão e as folhas recebidas, para saber quais precisam ser renovadas ou completadas.</li>
        </Lista>
        <Dica>A transcrição ajuda na consulta, mas quem prova é a certidão atualizada do cartório.</Dica>
      </>
    ),
  },
  {
    id: "imoveis",
    titulo: "Imóveis e salas/apts",
    resumo: "Imóveis (prédios, casas, apartamentos), suas salas/apts, áreas, IPTU e proprietários.",
    corpo: (
      <>
        <p>O sistema se organiza assim: <B>imóvel › salas/apts › contratos › lançamentos › recebimentos</B>. O <B>imóvel</B> é o prédio, a casa ou o apartamento, com codinome e endereço. Cada <B>sala/apt</B> pertence a um imóvel e usa o endereço dele. Um contrato abrange uma ou mais salas/apts, sempre do mesmo imóvel.</p>
        <p><B>Codinome:</B> é o nome curto do imóvel, com duas letras e quatro números. As letras são as iniciais das duas primeiras palavras da rua (sem contar “Rua”, “Avenida”, “de” ou “da”) e os números são o número do prédio. Exemplo: Rua das Flores Amarelas, 95, vira <B>FA0095</B>. Rua de uma palavra só usa as duas primeiras letras, e imóvel sem número usa 0000. Deixe o campo vazio e o sistema monta o codinome com o endereço. Dois imóveis nunca podem ter o mesmo codinome.</p>
        <p>Se mudar a rua ou o número de um imóvel já cadastrado, abra <B>Editar imóvel</B>, apague o codinome e salve: o sistema monta o novo. Se o codinome já existir em outro prédio, digite um diferente, no mesmo formato. Várias salas ou apartamentos do mesmo prédio ficam dentro do mesmo imóvel, cada um com o seu número.</p>
        <p><B>Apelido:</B> é o nome pelo qual a família conhece o imóvel, como “Edifício Primavera”. É opcional e aparece ao lado do codinome nesta tela, no patrimônio e na escolha do imóvel no menu.</p>
        <p>Para cadastrar outro prédio, use <B>Novo imóvel</B> no fim da tela (o CEP preenche o endereço) e depois <B>Nova sala/apt</B> dentro dele. O número da sala/apt só precisa ser único dentro do imóvel.</p>
        <p>No formulário do imóvel há a área <B>Colar dados</B>: cole o trecho de uma escritura, matrícula, anúncio ou e-mail com o nome e o endereço do prédio e clique em <B>Identificar e preencher</B>. O sistema reconhece o nome (por exemplo, “Edifício Primavera”), que vai para o apelido, o tipo (comercial, residencial ou misto) e o endereço, e completa o CEP pela rua quando ele não vier no texto. Confira os campos antes de salvar.</p>
        <p>Cada imóvel tem um ou mais <B>proprietários</B>, escolhidos entre as pessoas já cadastradas, cada um com seu percentual (por exemplo, 60% e 40%). Ao criar um imóvel, informe os proprietários no próprio formulário; os percentuais precisam somar 100%. Depois, use <B>Adicionar ou alterar proprietário</B> para incluir alguém ou mudar um percentual, e o <B>×</B> ao lado do nome para remover. Se a soma não fechar 100%, a tela avisa quanto falta.</p>
        <p>Cada imóvel também tem suas inscrições de IPTU.</p>
        <p><B>Alugado ou não alugado:</B> o sistema decide sozinho, pelos contratos. O imóvel aparece como <B>Alugado</B> enquanto tiver um contrato em vigor: ativo ou em desocupação, já iniciado e não vencido (ou com prorrogação automática). Sem contrato em vigor, aparece como <B>Não alugado</B>. O mesmo vale para cada sala/apt.</p>
        <Lista>
          <li><B>Para alugar:</B> clique em <B>Criar contrato de aluguel</B>, dentro do imóvel, e grave o contrato com status <B>Ativo</B>. Se o imóvel não for dividido em salas/apts, marque-o em <B>Imóvel inteiro</B>.</li>
          <li><B>Para deixar de constar como alugado:</B> abra o contrato, em <B>Dados e regras do contrato</B>, e mude o status para <B>Encerrado</B>.</li>
        </Lista>
        <p>Quem tem a permissão <B>Vê o patrimônio</B> abre, em cada imóvel, a <B>Ficha</B>, com matrícula, áreas e titulares.</p>
        <p>Os percentuais dos <B>proprietários</B> desta tela valem para os aluguéis e rateios. A propriedade registrada em cartório fica em <B>Titulares</B>, na ficha do imóvel, e pode ser diferente.</p>
        <p>Cada imóvel aparece num bloco com cor própria, alternando entre eles. Clique no nome para recolher ou abrir a lista de salas/apts; com vários imóveis, use <B>Recolher todas</B> ou <B>Expandir todas</B> no alto da tela.</p>
        <p>Cada sala/apt tem andar, áreas, situação (alugada, vaga, uso da proprietária, temporada, reforma), condomínio e IPTU padrão.</p>
        <p>A divisão do IPTU entre as salas/apts fica na tela <B>IPTU e rateio</B>.</p>
      </>
    ),
  },
  {
    id: "pessoas",
    titulo: "Pessoas",
    resumo: "Locatários, proprietários, fiadores e imobiliárias.",
    corpo: (
      <>
        <p><B>Colar dados:</B> no alto do cadastro, cole a qualificação copiada de um contrato (ou uma ficha com “Nome:”, “CPF:”…, ou uma assinatura de e-mail) e clique em <B>Identificar e preencher</B>. O sistema reconhece nome, CPF/CNPJ, RG, nacionalidade, estado civil, profissão, filiação, e-mail, celular, telefone e o endereço completo, e coloca cada um no seu campo. Confira e clique em Salvar.</p>
        <p>Cadastre CPF ou CNPJ (digite só os números; o sistema coloca os pontos, como em 000.000.000-00), contatos (WhatsApp e e-mail são usados nas cobranças) e endereço. Ao digitar o <B>CEP</B>, a rua, o bairro e a cidade são preenchidos. Sem o CEP, preencha rua, município e UF e use <B>Buscar CEP pelo endereço</B>: se a rua tiver mais de um CEP (por faixa de número), escolha na lista.</p>
        <p><B>Proprietários:</B> todos os titulares do patrimônio também aparecem aqui, mesmo sem contrato de aluguel. Quem é só vendedor ou credor antigo numa matrícula continua apenas no patrimônio.</p>
        <p><B>Filiação:</B> escreva os nomes como estão no documento da pessoa, em geral a mãe no primeiro campo e o pai no segundo. Se só houver um nome, deixe o outro campo vazio. Vale só para pessoa física.</p>
        <p><B>Data de óbito:</B> aparece no fim do cadastro só de quem tem a data registrada. Todos veem, e só o administrador altera. Quando uma pessoa falecer, o administrador clica em <B>Registrar óbito</B>, no fim do cadastro, informa a data e salva. A tecla Tab pula este campo, para ninguém preenchê-lo sem querer. O cadastro continua, porque o imóvel pode ficar em nome dela até o inventário, e a lista mostra a data ao lado do nome.</p>
        <p><B>Documentos:</B> na ficha da pessoa, o quadro Documentos guarda cópias de identidade, CPF, comprovantes, contrato social, procuração etc. Escolha a categoria, escreva uma descrição se quiser e envie o PDF ou a foto (no celular, dá para fotografar na hora).</p>
        <p><B>Empresas e representantes:</B> na ficha de uma pessoa jurídica aparece o quadro <B>Representantes</B>. Escolha a pessoa física, informe o cargo (sócio-administrador, diretor, procurador…) e marque o <B>principal</B>. Nos contratos, a empresa é qualificada “neste ato representada por” esse representante. Na ficha da pessoa física aparece o quadro <B>Representa</B>, com as empresas ligadas a ela.</p>
      </>
    ),
  },
  {
    id: "indices",
    titulo: "Índices",
    resumo: "IGP-M, IPCA, INPC, IPC-Fipe, IVAR.",
    corpo: (
      <>
        <p>Os índices são buscados no Banco Central todos os dias. O botão <B>Atualizar do Banco Central</B> força a busca na hora.</p>
        <p>O <B>IVAR</B> (FGV) não tem fonte pública automática: digite o valor mensal ou cole a série em <B>Colar série</B>.</p>
      </>
    ),
  },
  {
    id: "admin",
    titulo: "Administração",
    resumo: "Usuários, cobrança, contas e importação (só administrador).",
    corpo: (
      <Lista>
        <li><B>Usuários autorizados:</B> inclua o e-mail e o perfil. A pessoa já pode entrar. A coluna <B>Vê o patrimônio</B> libera a área Patrimônio para cada um.</li>
        <li><B>Cobrança por beneficiário:</B> para cada beneficiário, o nome que assina a cobrança e a conta com a chave PIX. Os <B>padrões gerais</B> (remetente, e-mail de envio e PIX) só valem quando o beneficiário não tem os seus.</li>
        <li><B>Contas bancárias</B> de cada titular.</li>
        <li><B>Modelos de mensagem</B> de WhatsApp e e-mail.</li>
        <li><B>Importar planilha antiga:</B> carrega o livro de locações usado antes do sistema. Envie a planilha e o arquivo de configuração (.json), que traz os proprietários, as salas/apts e as condições dos contratos. O arquivo de configuração tem dados pessoais e fica guardado só com o administrador, na pasta de trabalho. Com dados no sistema, é preciso marcar <B>Apagar os dados atuais e importar de novo</B>, que troca pessoas, contratos, lançamentos, pagamentos e despesas de todos os imóveis. Os imóveis com matrícula ou titular continuam, com tudo o que há no patrimônio, e os titulares que não estão na planilha continuam em Pessoas.</li>
      </Lista>
    ),
  },
  {
    id: "faq",
    titulo: "Perguntas frequentes",
    resumo: "Dúvidas comuns.",
    corpo: (
      <div className="space-y-3">
        <div><B>O link do e-mail de login não funciona.</B><br />Peça um link novo e abra no mesmo navegador em que pediu. Ou digite o código de 6 dígitos que vem no e-mail.</div>
        <div><B>Gerei o mês duas vezes. Duplicou?</B><br />Não. O sistema pula o que já existe.</div>
        <div><B>Um lançamento não deve ser cobrado.</B><br />Marque-o em Lançamentos e use <i>Alterar situação dos marcados</i> para isento ou cancelado. “Reabrir” desfaz.</div>
        <div><B>Lancei um pagamento errado.</B><br />Em Lançamentos, abaixo da tabela, fica a lista <B>Pagamentos destes lançamentos</B>. O administrador clica em <B>Desfazer</B> no pagamento errado (o sistema pede confirmação); os lançamentos voltam a ficar em aberto e a taxa retida vinculada é apagada. Depois é só registrar de novo.</div>
        <div><B>O aluguel mudou fora do reajuste (acordo).</B><br />No contrato, em Valores e vigências, registre o novo valor com motivo “acordo” e a data de início.</div>
        <div><B>Um locatário pagou vários meses juntos.</B><br />Filtre por contrato e situação “Em aberto”, marque todos os meses pagos e registre um único pagamento com o valor total.</div>
      </div>
    ),
  },
];

export function secao(id: string) {
  return SECOES.find((s) => s.id === id);
}
