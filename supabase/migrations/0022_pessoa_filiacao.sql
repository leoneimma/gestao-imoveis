-- Filiação das pessoas físicas, como aparece nos documentos: até dois nomes.
alter table pessoa add column if not exists filiacao_1 text;
alter table pessoa add column if not exists filiacao_2 text;
alter table pessoa drop constraint if exists pessoa_filiacao_so_pf;
alter table pessoa add constraint pessoa_filiacao_so_pf check ((filiacao_1 is null and filiacao_2 is null) or tipo = 'PF');
comment on column pessoa.filiacao_1 is 'Filiação: primeiro nome que consta no documento (em geral, a mãe). Só para pessoa física.';
comment on column pessoa.filiacao_2 is 'Filiação: segundo nome que consta no documento (em geral, o pai). Só para pessoa física.';
