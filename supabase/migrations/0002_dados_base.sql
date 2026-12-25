-- Tabelas de apoio (sem dados pessoais)
insert into tipo_conta (codigo, nome, natureza, ordem) values
  ('ALUGUEL', 'Aluguel', 'receita', 10),
  ('CONDOMINIO', 'Condomínio', 'encargo', 20),
  ('IPTU', 'IPTU', 'encargo', 30),
  ('AGUA', 'Água', 'encargo', 40),
  ('LUZ', 'Luz', 'encargo', 50),
  ('CAUCAO', 'Caução', 'garantia', 60),
  ('BENFEITORIA', 'Benfeitoria', 'ajuste', 70),
  ('MULTA_JUROS', 'Multa e juros', 'ajuste', 80),
  ('DESCONTO', 'Desconto', 'ajuste', 90),
  ('TEMPORADA', 'Receita de temporada', 'receita', 15);

insert into indice (codigo, nome, serie_sgs, fonte, observacao) values
  ('IGPM', 'IGP-M (FGV)', 189, 'BCB-SGS', null),
  ('IPCA', 'IPCA (IBGE)', 433, 'BCB-SGS', null),
  ('INPC', 'INPC (IBGE)', 188, 'BCB-SGS', null),
  ('IPCFIPE', 'IPC-Fipe', 193, 'BCB-SGS', null),
  ('IPCBR', 'IPC-Br (FGV)', 191, 'BCB-SGS', null),
  ('IVAR', 'IVAR (FGV)', null, 'manual', 'Sem série pública automática conhecida; lançar manualmente a partir do portal FGV.');

insert into classe_despesa (codigo, nome) values
  ('ELEVADOR', 'Elevador'),
  ('PPCI', 'PPCI'),
  ('MANUTENCAO', 'Manutenção predial'),
  ('LIMPEZA', 'Limpeza'),
  ('ENERGIA', 'Energia elétrica'),
  ('AGUA', 'Água/Esgoto'),
  ('IPTU', 'IPTU'),
  ('TAXA_ADM', 'Taxa de administração (imobiliária)'),
  ('OUTRO', 'Outro');

insert into modelo_mensagem (nome, canal, assunto, corpo) values
  ('Cobrança mensal', 'whatsapp', null,
   E'Olá, {{nome}}! Segue a cobrança da {{unidade}}, competência {{competencia}}:\n{{itens}}\nTotal: {{total}}\nVencimento: {{vencimento}}\nPIX: {{pix}}\nObrigado!'),
  ('Cobrança mensal', 'email', 'Cobrança {{unidade}} - competência {{competencia}}',
   E'Olá, {{nome}},\n\nSegue a cobrança da {{unidade}}, competência {{competencia}}:\n\n{{itens}}\n\nTotal: {{total}}\nVencimento: {{vencimento}}\nChave PIX: {{pix}}\n\nAtenciosamente,\n{{remetente}}')
on conflict do nothing;
