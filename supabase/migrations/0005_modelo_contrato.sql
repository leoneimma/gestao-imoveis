-- Modelo de contrato de locação comercial, montado a partir dos contratos em vigor.
-- Campos entre {{ }} vêm do sistema e podem ser
-- ajustados antes de gerar o arquivo. Blocos {{#campo}}...{{/campo}} só entram
-- quando o campo tem valor.
insert into modelo_documento (nome, tipo, conteudo) values ('Contrato de locação comercial', 'contrato', $modelo$# CONTRATO DE LOCAÇÃO DE IMÓVEL COMERCIAL
Pelo presente instrumento particular de contrato de locação de imóvel, as partes abaixo identificadas contratam, em conformidade com a legislação vigente, princípios contratuais e as cláusulas e condições abaixo expressas:
LOCADOR: {{locador_qualificacao}}.
{{locatario_rotulo}}: {{locatario_qualificacao}}.
## OBJETO
CLÁUSULA PRIMEIRA: A presente locação tem como objeto a SALA COMERCIAL de número {{sala}}, com área de aproximadamente {{area}} m², {{sala_descricao}}localizada no {{andar}}º pavimento da edificação do prédio comercial, sito na {{imovel_endereco}}.
## ALUGUEL, PRAZO, ENCARGOS E REAJUSTE
CLÁUSULA SEGUNDA: O prazo da presente locação é de {{prazo_meses}} ({{prazo_extenso}}) meses, iniciando em {{inicio_extenso}} e findando de pleno direito em {{fim_extenso}}, independente de notificação judicial ou extrajudicial. Findo o prazo, as partes não se opondo, o contrato será prorrogado automaticamente por tempo indeterminado. O valor mensal do aluguel é de {{aluguel}} ({{aluguel_extenso}}), mais IPTU, taxas de água, luz e despesas condominiais.{{#condicao_especial}} {{condicao_especial}}{{/condicao_especial}}
Parágrafo primeiro: O pagamento deverá ser efetuado até o dia {{dia_vencimento}} ({{dia_vencimento_extenso}}) do mês subsequente ao vencido, iniciando o primeiro pagamento até {{primeiro_vencimento}} e assim sucessivamente, mediante depósito bancário: {{dados_bancarios}}, em qualquer caso com envio do comprovante do depósito via WhatsApp para o celular {{contato_whatsapp}} ou e-mail {{contato_email}}.
Parágrafo segundo: O pagamento de aluguel e encargos efetuados após o dia {{dia_vencimento}} ({{dia_vencimento_extenso}}) de cada mês incorrerá em multa de {{multa_atraso}}% ({{multa_atraso_extenso}} por cento), acrescida de juros {{juros_tipo}} de {{juros_mes}}% ao mês, além de correção monetária. Esses encargos serão calculados sobre o débito, a partir do vencimento, proporcionalmente aos dias de atraso. Caso o atraso seja superior a 30 dias, {{o_locatario}} poderá ter o nome incluso no SPC/SERASA e a dívida será encaminhada a protesto em cartório de protesto de títulos, não impedindo ainda a judicialização para execução ou Ação de Despejo, independente de aviso, arcando com as despesas, custas processuais e honorários advocatícios, fixados em 20% do valor do débito.
Parágrafo terceiro: Além do valor do aluguel acima estabelecido, {{o_locatario}} pagará ou comprovará o pagamento das taxas de luz, água, condomínio, IPTU e seguro que vier a ser contratado na mesma data do vencimento dos aluguéis. Fica desde já ciente que a água será rateada com os demais ocupantes do imóvel. {{O_locatario}} deverá providenciar, no prazo de até 05 dias, a solicitação de transferência da conta de luz junto à RGE, autorizando desde já que o LOCADOR adote as providências nesse sentido se não o fizer, para o que deverá fornecer os documentos necessários, sob pena de infração contratual.
Parágrafo quarto: Do reajuste: O valor do aluguel sofrerá reajuste anual, com base no índice {{indices_texto}} publicado no mês de {{mes_reajuste}} ou outro indexador que lhes venha substituir, mas sempre pelo {{criterio_texto}}. Se houver deflação o aluguel permanecerá pelo último valor devido ou reajustado.
## FINALIDADE, CONDIÇÕES DE USO E BENFEITORIAS
CLÁUSULA TERCEIRA: A presente locação destina-se exclusivamente aos fins profissionais {{do_locatario}}{{#ramo}}, no ramo de {{ramo}}{{/ramo}}, não podendo dar ao imóvel outra destinação, ainda que parcial, sem o consentimento por escrito do LOCADOR, sob pena de grave infração contratual e rescisão do contrato, fazendo a ocupação de forma a não depreciar o imóvel, respeitando os direitos de vizinhança, zelando pela limpeza e conservação do imóvel, notadamente vidraças e corredores de acesso do pavimento ora locado, cumprindo e fazendo cumprir a convenção de condomínio e regulamento interno do edifício.
Parágrafo primeiro: {{O_locatario}} não poderá, sem o consentimento expresso e por escrito do LOCADOR, ceder, transferir ou sublocar total ou parcialmente o imóvel ora locado, nem empreender no imóvel reformas ou benfeitorias úteis ou necessárias. Não é permitido depositar no imóvel locado materiais inflamáveis, explosivos ou corrosivos, ficando {{o_locatario}} responsável pelos danos que causar.
Parágrafo segundo: As reformas ou benfeitorias, porventura consentidas pelo LOCADOR, de qualquer natureza, integrarão o imóvel. Após a resolução, rescisão ou resiliação do presente contrato, não conferirão {{ao_locatario}} direito de retenção ou indenização. É permitido o uso de adesivos, placas ou painéis de identificação da empresa nas esquadrias externas, respeitando as regras do regimento interno/convenção do condomínio. Ao término da locação, esses elementos devem ser removidos, restaurando o imóvel ao seu estado original.
Parágrafo terceiro: {{O_locatario}} declara haver recebido o imóvel ora locado em perfeitas condições de habitabilidade e utilização, em especial no que concerne ao revestimento, pisos e instalações em pleno funcionamento, obrigando-se pela conservação do imóvel e a fazer por sua conta as reparações decorrentes do uso, no curso da locação, de modo especial as referentes a vazamentos e obstruções que venham a surgir no sistema de água e esgoto, devendo restituir o imóvel ao final da locação no mesmo estado em que o recebeu, salvo as deteriorações decorrentes do uso normal.
Parágrafo quarto: {{O_locatario}} declara que por ocasião da entrega do imóvel não poderá haver qualquer tipo de cobrança, seja de que maneira for, no tocante a valores referentes a “ponto comercial” ou “luvas”, em função de que no momento da locação não foi cobrado nenhum valor a este título.
## DESOCUPAÇÃO
CLÁUSULA QUARTA: Este contrato somente será rescindido quando {{o_locatario}} estiver quite com todas as obrigações assumidas neste instrumento particular. Ao entregar o imóvel, além de cumprir os itens da vistoria, {{o_locatario}} apresentará prova de quitação das taxas de luz, água, condomínio e IPTU. No caso de assim não proceder, sujeitar-se-á ao pagamento da multa contratual estipulada neste contrato, além da obrigação de reparar os danos porventura existentes, respondendo pelos aluguéis e despesas decorrentes da locação, até a efetiva entrega de chaves, quitação dos aluguéis e demais despesas e taxas.
Parágrafo único: Antes do término do prazo acordado, o LOCADOR não pode retomar o imóvel, exceto em caso de infração contratual. {{O_locatario}}, após qualquer período dentro dos primeiros 12 (doze) meses, tem o direito de rescindir a locação, pagando uma multa equivalente a {{multa_rescisoria}} meses de aluguel. Após os 12 meses ou durante a vigência por prazo indeterminado, ambas as partes podem rescindir o contrato sem justificativa, desde que uma notifique a outra com antecedência de {{aviso_previo}} dias.
{{#fiador_qualificacao}}## FIANÇA
CLÁUSULA QUINTA: Assina na condição de {{fiador_rotulo_min}} do presente contrato de locação comercial:
{{fiador_qualificacao}}{{#fiador_garantia}}, deixando como garantia {{fiador_garantia}}{{/fiador_garantia}}, como principal pagador(a) {{do_locatario}}, renunciando expressamente o benefício de ordem nos termos do art. 828, parágrafo I do CC, respondendo solidariamente por todos os pagamentos descritos neste contrato até a efetiva entrega das chaves ao LOCADOR, ratificando o termo de vistoria do imóvel, sendo por ele também responsável.
Parágrafo primeiro: Da prorrogação automática da fiança: Ajustam as partes que em caso de prorrogação do contrato principal, a fiança (pacto acessório) também será prorrogada, seguindo a sorte do principal, ciente {{fiador_artigo}} {{fiador_rotulo_min}} de que garantirá um contrato por tempo indeterminado.
Parágrafo segundo: No período de prorrogação contratual, caso não deseje mais o encargo, {{fiador_artigo}} {{fiador_rotulo_min}} notificará o LOCADOR mediante Carta AR e/ou e-mail {{email_notificacao}}, desde que devidamente respondido, sendo dever das partes manter endereços e telefones atualizados.
{{/fiador_qualificacao}}{{#garantia_caucao}}## GARANTIA
CLÁUSULA QUINTA: Em garantia das obrigações assumidas, {{o_locatario}} entrega neste ato, a título de caução, o valor de {{garantia_caucao}}, que será depositado em caderneta de poupança e devolvido ao final da locação, com os rendimentos, descontados eventuais débitos.
{{/garantia_caucao}}## DISPOSIÇÕES GERAIS
CLÁUSULA SEXTA: A falta de cumprimento de quaisquer das cláusulas e condições consignadas neste contrato, e na legislação vigente, importará em sua plena rescisão, independentemente de aviso, notificação ou interpelação judicial ou extrajudicial, ficando a parte infratora sujeita ao pagamento de multa contratual equivalente a {{multa_rescisoria}} meses de aluguel atualizado, sem prejuízo de outras responsabilidades.
CLÁUSULA SÉTIMA: A citação, intimação ou notificação relativas a qualquer situação originada deste instrumento, inclusive para o efeito de rescisão contratual, ação de despejo, ou cobrança de multa, aluguel, retomada do imóvel, seguro, reajuste ou revisão de aluguel, denúncia, reivindicatória, reintegração de posse, etc., far-se-á mediante e-mail desde que a parte receba resposta sobre o recebimento no prazo de 3 dias; ou mediante correspondência A.R. (Aviso de Recebimento) pelo Correio ou carta através do Registro Civil de Títulos e Documentos (art. 58, IV, Lei das Locações). A providência será considerada como legal e definitivamente consumada se feita {{ao_locatario}} no mesmo formato, ou a quem for encontrado no imóvel locado, presumindo-se, para todos os efeitos, ser legítimo representante {{do_locatario}} conforme desde já acordado.
CLÁUSULA OITAVA: {{O_locatario}} expressamente renuncia ao estabelecido no art. 51 da Lei 8.245/91, que declara conhecer, autorizando irrevogavelmente, desde já, a retomada pelo LOCADOR do imóvel locado, imediatamente findo o prazo determinado (art. 56 da Lei), fixado na presente avença, acaso não haja renovação da locação nas condições e prazo determinados neste instrumento, por via de novo contrato por escrito, prevalecendo o princípio da intervenção mínima e a excepcionalidade da revisão contratual.
CLÁUSULA NONA: O LOCADOR não terá qualquer responsabilidade perante {{o_locatario}} por casos fortuitos, ou seja, incêndio, arrombamento, temporal.
CLÁUSULA DÉCIMA: Fica eleito o foro da Comarca de {{foro}} para a solução judicial das questões, pendências ou incidentes que surgirem com fundamento na presente locação ou em norma legal.
CLÁUSULA DÉCIMA PRIMEIRA: Os contratantes são obrigados a guardar, assim na conclusão do contrato, como em sua execução, os princípios de probidade e boa-fé. Sendo dever das partes manter endereços, e-mails e telefones atualizados.
E assim, por estarem justos e contratados, assinam o presente instrumento. Por fim, as partes expressamente concordam em utilizar e reconhecem como válida qualquer forma de comprovação de anuência/prorrogação/aditivo aos termos do presente instrumento em formato eletrônico e/ou digital, em especial para notificações e avisos, que será suficiente para a validade jurídica e integral vinculação das Partes ao seu inteiro teor. Fica estabelecido que a assinatura digital produzirá os mesmos efeitos jurídicos e legais que uma assinatura física, sendo plenamente aceita pelas partes como meio de formalização e validação deste contrato.
{{cidade_data}}.
___
>> {{locador_nome}}
>> LOCADOR
___
>> {{locatario_nome}}
>> {{locatario_rotulo}}
{{#fiador_nome}}___
>> {{fiador_nome}}
>> {{fiador_rotulo}}
{{/fiador_nome}}
Testemunhas:
___
>> Nome e CPF
___
>> Nome e CPF$modelo$)
on conflict (nome) do update set conteudo = excluded.conteudo, atualizado_em = now();

insert into modelo_documento (nome, tipo, conteudo) values ('Notificação de reajuste', 'notificacao_reajuste', $modelo$# NOTIFICAÇÃO DE REAJUSTE DE ALUGUEL
{{cidade_data}}.
Prezado(a) {{locatario_nome}},
Conforme previsto no contrato de locação da sala {{sala}}, situada na {{imovel_endereco}}, comunicamos o reajuste anual do aluguel, com data-base em {{reajuste_data_base}}.
O índice aplicado foi o {{reajuste_indice}}, acumulado de {{reajuste_percentual}} no período de {{reajuste_janela}}, pelo {{criterio_texto}} entre os índices previstos no contrato ({{indices_texto}}).
O aluguel passa de {{reajuste_valor_anterior}} para {{reajuste_valor_novo}} ({{reajuste_valor_novo_extenso}}), a partir da competência de {{reajuste_aplicar_em}}, mantidos os demais encargos (condomínio, IPTU, água e luz).
Permanecemos à disposição para esclarecimentos.
___
>> {{locador_nome}}
>> LOCADOR$modelo$)
on conflict (nome) do update set conteudo = excluded.conteudo, atualizado_em = now();
