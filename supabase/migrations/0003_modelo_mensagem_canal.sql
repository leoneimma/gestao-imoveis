-- Um modelo com o mesmo nome por canal (WhatsApp e e-mail).
alter table modelo_mensagem drop constraint modelo_mensagem_nome_key;
alter table modelo_mensagem add constraint modelo_mensagem_nome_canal_key unique (nome, canal);
insert into modelo_mensagem (nome, canal, assunto, corpo) values
  ('Cobrança mensal', 'email', 'Cobrança {{unidade}} - competência {{competencia}}',
   E'Olá, {{nome}},\n\nSegue a cobrança da {{unidade}}, competência {{competencia}}:\n\n{{itens}}\n\nTotal: {{total}}\nVencimento: {{vencimento}}\nChave PIX: {{pix}}\n\nAtenciosamente,\n{{remetente}}')
on conflict do nothing;
