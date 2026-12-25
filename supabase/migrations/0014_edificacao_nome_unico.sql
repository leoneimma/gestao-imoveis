-- O nome (código) da edificação não pode se repetir, sem diferenciar maiúsculas nem espaços nas pontas.
-- Antes, remove a PA5712 duplicada que ficou vazia (sem salas, proprietários, matrículas, contratos nem despesas).
delete from imovel i
where i.id = '7a8f7c82-9524-4060-9a07-b3fc4d938e49'
  and not exists (select 1 from unidade where imovel_id = i.id)
  and not exists (select 1 from imovel_proprietario where imovel_id = i.id)
  and not exists (select 1 from matricula_iptu where imovel_id = i.id)
  and not exists (select 1 from contrato where imovel_id = i.id)
  and not exists (select 1 from despesa where imovel_id = i.id);

update imovel set nome = btrim(nome) where nome <> btrim(nome);
create unique index imovel_nome_unico on imovel (lower(btrim(nome)));
