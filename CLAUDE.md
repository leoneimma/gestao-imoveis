# Meus Imóveis (gestao-imoveis): regras e contexto

Sistema web da família para cuidar dos imóveis: contratos, lançamentos, pagamentos, cobranças, reajustes, despesas, IPTU, temporada e patrimônio (matrículas e titulares).
Este arquivo orienta quem mexe no código, com qualquer ferramenta. **Mantenha-o em dia na mesma mudança que o deixar desatualizado.**

## Regras que valem sempre

- Escrever em português simples nas telas, na ajuda, nos commits e nos pull requests. Orientações ao dono do projeto são passo a passo, com links diretos.
- **O repositório é público.** Não incluir nomes de locatários, CPF, telefone, e-mail, valores de contratos, chaves ou senhas, nem em testes, exemplos, migrações, textos da ajuda, pull requests ou neste arquivo. Nos exemplos, usar nomes e endereços inventados.
- **O histórico recomeçou em 25/12/2026.** Quem tinha uma cópia do código anterior a essa data deve apagá-la e clonar de novo. Nunca enviar branches nem commits da cópia antiga, porque eles contêm dados pessoais.
- Nada de mudança no banco de produção, exclusão em massa ou envio de mensagem sem autorização do dono.
- Fases, versões e tarefas ficam no documento único do projeto, mantido fora do repositório. Quem fizer uma mudança avisa o dono, para que ela seja registrada.

## Documentos que acompanham o sistema

Regra do dono do projeto: a ajuda e os mapas das tabelas nunca ficam desatualizados. Toda mudança que altere telas, regras, permissões ou tabelas inclui, no mesmo PR:

1. **Ajuda** (`src/lib/ajuda.tsx`): a seção de cada tela afetada, e as descrições do menu (`src/lib/menu.ts`).
2. **Mapa na tela Ajuda** (`src/components/MapaTabelas.tsx`): tabelas, descrições e ligações. O teste `tests/mapa-tabelas.test.ts` falha se faltar ou sobrar uma tabela.
3. **Este arquivo**: o mapa de dados, as telas e as regras de negócio.
4. **Mapas em HTML e PDF**: não ficam no repositório. Se a estrutura do banco mudou, gere os dois de novo depois de aplicar a migração em produção e substitua as cópias na pasta de trabalho do dono. O gerador e as instruções estão nos arquivos do projeto no Claude, em `mapa/`.

Antes de terminar, procure na ajuda o nome das telas, dos botões e das tabelas que mudaram.

## Arquitetura e tecnologia

| Camada | O que é usado |
|---|---|
| Aplicação | Next.js 15 (App Router, Server Components e Server Actions), React 19, TypeScript, Tailwind CSS 4 |
| Banco, login e arquivos | Supabase: Postgres 17 na região `sa-east-1`, projeto `amfjmxzhmokjwgduroyy`, Auth, Storage e Row Level Security (RLS) |
| Hospedagem | Vercel, plano gratuito. Todo merge na `main` publica sozinho |
| Endereço de produção | https://meus-imoveis-gestao.vercel.app |
| Código | https://github.com/leoneimma/gestao-imoveis (repositório **público**) |
| Bibliotecas principais | `@supabase/ssr`, `zod`, `docx` (Word), `exceljs` e `jszip` (planilha), `pdfjs-dist` (texto dos PDFs) |
| APIs públicas | Banco Central (SGS) para índices, ViaCEP e BrasilAPI para CEP e CNPJ, IBGE para municípios |

Rotina automática: `vercel.json` chama `/api/cron/indices` todo dia às 9h UTC (6h em Brasília) para buscar os índices no Banco Central. Ela depende de `SUPABASE_SECRET_KEY` e `CRON_SECRET`. Se uma delas faltar, a busca não roda e os registros da Vercel (Logs) dizem qual falta. Para conferir se está rodando, veja a data mais recente de `coletado_em` em `indice_valor`.

Rotina contra a pausa do banco: `.github/workflows/manter-banco-ativo.yml` consulta o Supabase duas vezes por dia (7h23 e 19h23 em Brasília), porque o plano gratuito pausa o banco com pouco uso em 7 dias. Ela usa a chave pública, guardada no segredo `SUPABASE_PUBLISHABLE_KEY` do GitHub (Settings, Secrets and variables, Actions), e não recebe dados, porque o acesso sem login não vê nenhuma linha. As tabelas consultadas precisam continuar com `select` para `anon`; se isso mudar, ajuste a rotina. O último passo renova o agendamento, que o GitHub desliga após 60 dias sem mudança no código. Se falhar, o GitHub avisa o dono por e-mail.

### Onde fica cada coisa no código

| Caminho | Conteúdo |
|---|---|
| `src/app/(app)/<tela>/page.tsx` | A tela. As gravações dela ficam em `acoes.ts`, na mesma pasta |
| `src/app/api/` | Rotas de CEP, CNPJ, anexos, PDFs de contrato, documentos Word, arquivos do patrimônio e a rotina dos índices |
| `src/middleware.ts` | Exige login e guarda o imóvel escolhido no cookie `edif` |
| `src/lib/auth.ts` | `sessao`, `exigirLancar`, `exigirAdmin`, `exigirVerPatrimonio`, `exigirEditarPatrimonio` |
| `src/lib/menu.ts`, `src/lib/ajuda.tsx` | Menu com a descrição de cada tela, e o manual do sistema |
| `src/lib/edificacao-atual.ts` | Lê o imóvel escolhido no menu lateral |
| `src/lib/ocupacao.ts` | Deduz dos contratos se a sala ou o imóvel está alugado |
| `src/lib/reajuste.ts`, `reajustes-pendentes.ts` | Reajuste em cadeia e encargos de atraso |
| `src/lib/rateio.ts` | Divide valores em centavos pelo maior resto, de modo que a soma fecha exata |
| `src/lib/mensagem.ts`, `envio.ts` | Texto da cobrança e envio por WhatsApp ou e-mail |
| `src/lib/contrato-vars.ts`, `documento.ts` | Campos dos modelos e geração do Word |
| `src/lib/codinome.ts` | Monta e confere o codinome do imóvel |
| `src/lib/colar-pessoa.ts`, `colar-edificacao.ts` | "Colar dados": reconhece pessoa ou imóvel num texto |
| `src/lib/format.ts`, `form.ts` | Formatação e leitura de números com vírgula |
| `src/lib/importar-plano.ts` | Importação da planilha antiga. Os dados de pessoas, salas e contratos vêm de um `.json` à parte, conferido em `importar-config.ts`, que fica com o dono e nunca entra no repositório |
| `src/lib/indices.ts`, `indices-db.ts` | Busca e gravação dos índices |
| `src/lib/patrimonio.ts` | Regras das matrículas, atos e titulares |
| `src/components/` | Peças de tela, inclusive `MapaTabelas.tsx` (o mapa que aparece na Ajuda) |
| `supabase/migrations/` | Todas as mudanças do banco, numeradas e em ordem |
| `tests/` | Testes das regras de cálculo e do mapa |

### Telas

| Grupo do menu | Telas (caminho) |
|---|---|
| Dia a dia | Painel (`/`), Lançamentos (`/lancamentos`), Cobranças (`/cobrancas`) |
| Cadastros | Patrimônio (`/patrimonio`) e Enviar PDFs (`/patrimonio/enviar`), só para quem tem a permissão, Imóveis e salas/apts (`/imoveis`), Pessoas (`/pessoas`), Índices (`/indices`) |
| Financeiro | Contratos (`/contratos`), Reajustes (`/reajustes`), Documentos (`/documentos`), Despesas (`/despesas`), IPTU e rateio (`/iptu`), Temporada (`/temporada`), Relatórios (`/relatorios`) |
| Sistema | Ajuda e manual (`/ajuda`), Administração (`/admin`) e Importar planilha (`/admin/importar`), só para administrador |

### Variáveis de ambiente (nomes, nunca os valores)

`NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` são obrigatórias. `SUPABASE_SECRET_KEY` e `CRON_SECRET` servem à rotina dos índices. `RESEND_API_KEY`, `WHATSAPP_TOKEN` e `WHATSAPP_PHONE_ID` são opcionais e ligam o envio automático. Os valores ficam na Vercel, em Settings, Environment Variables.

### Comandos

```bash
npm install
cp .env.example .env.local   # preencher as variáveis
npm run dev                  # abre em http://localhost:3000
npm test                     # testes das regras de cálculo e do mapa
npm run lint
npm run build
```

## Como fazer uma mudança

1. Trabalhar numa branch e abrir um pull request para a `main`. O merge publica o sistema: o dono do projeto faz o merge no GitHub ou autoriza a publicação na conversa com o Claude. Sem autorização, nada é publicado.
2. Atualizar na mesma mudança a ajuda, o mapa das tabelas e este arquivo, quando forem afetados.
3. Rodar `npm test`, `npm run lint` e `npm run build` antes de entregar.
4. Se mudar o banco:
   - criar um arquivo novo em `supabase/migrations`, com o próximo número, sem alterar os já aplicados;
   - testar primeiro numa cópia local do Postgres;
   - aplicar em produção só com autorização do dono. O pedido do Supabase aparece dentro da conversa no app do Claude e expira em cerca de 1 minuto, então avisar antes de enviar. Escrever "aprovado" no chat não substitui o clique;
   - combinar a ordem entre a migração e o merge, para o sistema no ar não pedir uma coluna que ainda não existe.
5. Tabela nova precisa de RLS e políticas de acesso. Função nova precisa de `set search_path` e de permissão só para quem está logado.
6. Conferir na tela depois de publicar. Quem estava com a página aberta precisa recarregar com Ctrl+F5.

## Mapa de dados

Situação em produção, conferida em 25/12/2026: 48 tabelas, migrações 0001 a 0009 e 0011 a 0023 aplicadas. A 0010 não existe: foi substituída pela 0020, com o cálculo corrigido, antes de ser aplicada.

Toda semana é feita uma cópia do banco, com teste de restauração, guardada fora do repositório. A cópia não inclui os arquivos enviados (contratos, documentos e PDFs das matrículas).

### Como as tabelas se encadeiam

```
pessoa ── proprietario ── imovel_proprietario (percentual) ── imovel
                                                                │
        ┌──────────────────────┬───────────────┬────────────────┤
     unidade (sala/apt)   matricula_iptu     despesa      pat_registro (matrícula)
        │                      │               │                │
  contrato_unidade         iptu_anual    despesa_rateio      pat_ato
        │                                                       │
     contrato ── contrato_parte ── pessoa                  pat_ato_parte
        ├── contrato_valor (valores com vigência)
        ├── garantia, reajuste, contrato_evento
        └── lancamento ── pagamento_alocacao ── pagamento
```

### Pessoas

| Tabela | Guarda | Liga-se a |
|---|---|---|
| `pessoa` | Pessoa física ou jurídica: documento, contatos, endereço e, só para pessoa física, `filiacao_1`, `filiacao_2` e `data_obito` | `municipio` |
| `pessoa_representante` | Quem representa cada empresa, cargo e o principal | `pessoa` (empresa e representante) |
| `proprietario` | Quais pessoas são donas de imóveis, conta padrão e nome que assina a cobrança (`remetente_nome`) | `pessoa`, `conta_bancaria` |
| `conta_bancaria` | Banco, agência, conta e chave PIX de cada titular | `pessoa` |
| `municipio` | Municípios do IBGE | |

### Imóveis e salas

| Tabela | Guarda | Liga-se a |
|---|---|---|
| `imovel` | Todos os imóveis, alugados ou não: codinome único (`nome`), `apelido`, endereço, tipo, situação, áreas, CIB e códigos do IRPF. `nos_alugueis` diz se toda a equipe vê o imóvel ou só quem vê o patrimônio | `municipio` |
| `imovel_proprietario` | Percentual de cada proprietário nos aluguéis e rateios | `imovel`, `proprietario` |
| `unidade` | Sala ou apartamento: código, andar, áreas, situação, quem usa, condomínio e IPTU padrão | `imovel`, `matricula_iptu`, `proprietario` |
| `matricula_iptu` | Inscrições de IPTU e a área de cada uma | `imovel` |
| `iptu_anual` | Valor do IPTU de cada inscrição, por ano | `matricula_iptu` |
| `leitura_consumo` | Leituras de luz e água | `unidade` |
| `rateio_iptu` | Parte de cada sala no IPTU do ano e quem paga | `imovel`, `unidade`, `contrato`, `proprietario` |
| `acerto_proprietario` | Quitação do saldo anual entre os proprietários | `imovel`, `proprietario`, `tipo_conta` |

### Contratos

| Tabela | Guarda | Liga-se a |
|---|---|---|
| `contrato` | Imóvel, locador, beneficiário, imobiliária e taxa, prazo, vencimento, índices, critério e mês do reajuste, multa e juros | `imovel`, `proprietario` (locador e beneficiário), `pessoa` (administradora), `conta_bancaria`, `indice` |
| `contrato_unidade` | As salas do contrato | `contrato`, `unidade` |
| `contrato_parte` | Locatário, fiador, contato de cobrança, testemunha e procurador; `principal` marca o primeiro locatário | `contrato`, `pessoa` |
| `contrato_valor` | Aluguel, condomínio e IPTU com início e fim de vigência e motivo | `contrato`, `tipo_conta`, `reajuste` |
| `reajuste` | Janela, índices apurados, percentual, valor anterior e novo, situação | `contrato` |
| `garantia` | Caução, fiador, imóvel, seguro ou título | `contrato`, `conta_bancaria`, `pessoa` |
| `contrato_evento` | Fatos do contrato, como aditivo e desocupação | `contrato` |

### Financeiro

| Tabela | Guarda | Liga-se a |
|---|---|---|
| `lancamento` | Cada valor devido: competência (sempre dia 1), conta, valor, vencimento e situação | `contrato`, `unidade`, `tipo_conta`, `proprietario` (beneficiário), `pessoa` (responsável) |
| `pagamento` | Cada recebimento: data, valor bruto, valor retido pela imobiliária, meio e conta | `pessoa`, `conta_bancaria` |
| `pagamento_alocacao` | Quanto de cada pagamento quitou cada lançamento | `pagamento`, `lancamento` |
| `encargo_atraso` | Correção, juros e multa calculados | `lancamento` |
| `despesa` | Gastos do imóvel, da sala ou do contrato, inclusive a taxa da imobiliária | `imovel`, `unidade`, `contrato`, `classe_despesa`, `proprietario`, `pagamento` |
| `despesa_rateio` | Divisão da despesa entre as salas | `despesa`, `unidade` |
| `reserva_temporada` | Reservas por diária: hóspede, datas, valor e taxas | `unidade` |

### Patrimônio (acesso restrito)

| Tabela | Guarda | Liga-se a |
|---|---|---|
| `pat_registro` | Matrículas e transcrições no Registro de Imóveis, inclusive de terceiros, para referência | `imovel` |
| `pat_ato` | Atos de cada registro (R, AV ou T): data, natureza, valor na moeda da época, ônus, cancelamento e conferência | `pat_registro`, `pat_ato` (o que cancelou) |
| `pat_ato_parte` | Transmitente, adquirente, credor, usufrutuário | `pat_ato`, `pat_titular` |
| `pat_titular` | Titulares conforme o registro. Ao incluir um titular, o banco o liga a uma pessoa e a cadastra se faltar | `pessoa` |
| `pat_titularidade` | Fração exata de cada titular, direito (plena, nua ou usufruto), início, fim e ato de origem. `presumida` marca o que falta confirmar | `imovel`, `pat_titular`, `pat_ato` |
| `pat_certidao` | Certidões: data, folhas e código de autenticidade | `pat_registro`, `pat_arquivo` |
| `pat_arquivo` | PDFs das matrículas | `pat_registro` |
| `pat_pagina` | Texto de cada página, usado na pesquisa | `pat_arquivo` |

### Apoio e sistema

| Tabela | Guarda |
|---|---|
| `indice`, `indice_valor` | Índices e variação mensal: IGP-M (série 189), INPC (188), IPCA (433), IPC-Br (191), IPC-Fipe (193) e IVAR (sem fonte automática) |
| `tipo_conta` | Contas de cobrança: aluguel, condomínio, IPTU, água, luz, benfeitoria, caução, desconto, multa e juros, temporada |
| `classe_despesa` | Água, elevador, energia, IPTU, limpeza, manutenção, PPCI, taxa de administração, outro |
| `modelo_documento`, `documento_gerado` | Modelos de contrato e notificação com campos `{{...}}`, e o registro do que foi gerado |
| `modelo_mensagem`, `cobranca_envio` | Modelos de cobrança e o histórico de envios |
| `anexo` | Arquivos ligados a uma pessoa ou contrato, por categoria |
| `usuario_autorizado`, `perfil` | Quem pode entrar, com que papel e se vê o patrimônio; e quem já entrou |
| `auditoria` | Tudo o que foi incluído, alterado ou excluído, por quem e quando |
| `configuracao` | Ajustes gerais |

### Situações possíveis

- Contrato: `minuta`, `ativo`, `em_desocupacao`, `encerrado`.
- Sala: `alugada`, `vaga`, `uso_proprietario`, `temporada`, `reforma`.
- Lançamento: `aberto`, `parcial`, `pago`, `isento`, `rateio`, `cancelado`.
- Reajuste: `calculado`, `comunicado`, `aplicado`, `dispensado`.
- Critério de reajuste: `maior`, `media`, `unico`.

### Funções, visões e arquivos

- `vw_lancamento_saldo`: lançamento com valor pago, saldo e situação. **Para saber o que está pago, usar `situacao` desta visão.** A coluna `status` da tabela fica `aberto` mesmo depois do pagamento.
- `vw_pat_onus_vigente`: ônus ainda em vigor.
- `gerar_lancamentos(competência)`: cria os lançamentos do mês sem duplicar.
- `ratear_iptu(imóvel, ano)` e `acerto_iptu(imóvel, ano)`: dividem o IPTU e calculam o saldo entre os proprietários. A primeira grava com permissão própria e confere dentro dela se a pessoa pode lançar e ver o imóvel.
- `valor_vigente(contrato, conta, data)`: valor válido naquela data.
- `papel_atual`, `pode_ler`, `pode_lancar`, `e_admin`, `pode_ver_patrimonio`, `pode_editar_patrimonio`: usadas nas políticas de acesso.
- Travas no banco: contrato, despesa, rateio e lançamento não aceitam sala de outro imóvel; quem usa a sala precisa ser proprietário do imóvel; o codinome do imóvel (`imovel.nome`) é único e tem sempre duas letras maiúsculas e quatro algarismos.
- Áreas privadas de arquivos: `contratos` e `documentos` (20 MB por arquivo) e `patrimonio` (50 MB). Os arquivos abrem por link temporário.

## Regras de negócio

### Estrutura e nomes
- Imóvel, depois sala/apt. Da sala saem o contrato e as receitas; do imóvel e da sala saem as despesas e o IPTU.
- Nas telas usar **Imóvel** e **Sala/apt**. No código e no banco os nomes são `imovel` e `unidade`, e há trechos antigos com "edificação". Nas mensagens ao locatário, escrever "Sala 101".
- **Codinome do imóvel** (`imovel.nome`): iniciais das duas primeiras palavras da rua e o número do prédio com quatro algarismos. Rua das Flores Amarelas, 95 = `FA0095`. Rua de uma palavra só usa as duas primeiras letras; sem número, `0000`. A regra está em `src/lib/codinome.ts`. O nome livre fica em `apelido`. A chave técnica das ligações continua sendo o `id`.
- O contrato pode ter várias salas, sempre do mesmo imóvel. O imóvel vem da sala escolhida.
- Imóvel sem divisão interna usa uma única sala, "Inteiro".
- O imóvel escolhido no menu lateral vale para todas as telas e fica guardado no aparelho.
- **Alugado é só o que tem contrato em vigor.** Isso nunca é marcado à mão.
- Todo titular do patrimônio está em `pessoa`. As partes antigas dos atos que não são titulares ficam só em `pat_ato_parte`, que é restrita.
- Titular falecido continua como titular até o inventário constar da matrícula. A data fica em `pessoa.data_obito`, e a ficha do imóvel avisa. Na tela Pessoas, todos veem a data quando ela existe e só o administrador a altera; quem não tem data não mostra o campo, e o administrador usa o link "Registrar óbito".
- Percentual nos aluguéis (`imovel_proprietario`) é diferente da propriedade no cartório (`pat_titularidade`). Não misturar.

### Lançamentos e pagamentos
- Um lançamento por contrato, sala, competência e conta. O vencimento é no dia do contrato, no mês seguinte ao da competência.
- Contrato com várias salas: aluguel, condomínio e IPTU são divididos pela área total de cada sala. A soma fecha ao centavo.
- Valores têm vigência. Reajuste, desconto ou acordo cria nova linha em `contrato_valor`; nada é sobrescrito.
- Sala usada por proprietário gera só condomínio e IPTU, com situação `rateio`. Nunca vira dívida nem aluguel fictício.
- Aluguel por imobiliária é lançado pelo valor bruto. A taxa retida é informada no pagamento e vira despesa do contrato.
- Locador é quem assina; beneficiário é quem recebe e declara a renda. Podem ser pessoas diferentes.
- Desfazer pagamento é só do administrador. Os lançamentos voltam a ficar em aberto e a taxa retida é apagada.

### Reajustes e atraso
- O reajuste usa os 12 meses anteriores ao mês da data-base. O critério (maior, média ou único) fica em cada contrato. Deflação não reduz o aluguel.
- Reajustes atrasados são calculados em cadeia e podem ser aplicados, comunicados ou dispensados.
- **O IVAR não tem nenhum valor cadastrado.** Os índices sem dados ficam fora da conta, então cadastrar o IVAR antes de reajustar contrato que o usa.
- Atraso: correção, juros ao mês e multa, conforme o contrato.

### IPTU, a partir de 2027
- A soma dos carnês é dividida pela área total de cada sala, com a área comum distribuída na mesma proporção.
- Sala alugada: 12 parcelas no contrato. Uso do proprietário: paga quem usa. Vaga ou temporada: divide pelo percentual dos proprietários.
- Contrato com várias salas: a parcela do mês é dividida entre as salas pela área, e a soma fecha com o valor do contrato.
- Até sair o carnê do ano, usar o último como estimativa. O acerto entre proprietários é anual.

### Despesas e cobranças
- Toda despesa pertence a um imóvel. O rateio pode ser por área ou pelo percentual dos proprietários. "Pago por" aceita terceiros a reembolsar.
- A cobrança leva o nome e o PIX do **beneficiário do contrato**.
- Sem as chaves de envio, o botão abre o WhatsApp Web ou o e-mail com a mensagem pronta, e a pessoa confirma o envio.

### Acesso
- Só entra quem está em `usuario_autorizado`, com login Google ou código de 6 dígitos por e-mail. O banco recusa outros cadastros.
- `admin` faz tudo; `operador` lança, cria contratos e gera documentos; `leitor` só consulta.
- O patrimônio depende da permissão "Vê o patrimônio", e só o administrador o altera.

### Padrão das telas
- CPF aparece como 000.000.000-00 e CNPJ como 00.000.000/0000-00, na tela e enquanto se digita (`cpfCnpj` e `DocumentoCampo`). O banco guarda só os algarismos.
- Vírgula decimal ao digitar e ao mostrar: "1.500" é mil e quinhentos. Rótulos com a unidade, como (m²) e (R$).
- Tabelas com cabeçalho azul-claro, linhas alternadas em branco e cinza e totais em verde-claro.
- Exclusão sempre com confirmação na própria tela, em dois toques. Não usar a janela de confirmação do navegador, que falha em alguns celulares.
- Envio de arquivo aceita arrastar e soltar. No celular, aceita foto.
- Erros aparecem como aviso na tela, em português simples.
- Cada tela tem ajuda própria (botão "Como usar" ou tecla F1).
