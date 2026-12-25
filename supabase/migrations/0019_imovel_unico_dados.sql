-- Imóvel em uma só tabela, passo 2 de 2: move os dados de pat_imovel para imovel e apaga pat_imovel.
-- Aplicar depois de publicar as telas novas. Se alguma conferência falhar, nada muda.

create temp table _destino on commit drop as
  select p.id as pat_id, coalesce(p.imovel_id, p.id) as imovel_id, p.imovel_id is not null as ja_existia from pat_imovel p;

-- Os que não estavam nos aluguéis entram como linhas novas, com o mesmo código.
insert into imovel (id, nome, tipo, nos_alugueis, classificacao, situacao, zona, logradouro, numero, complemento, bairro, cep, municipio_nome, uf,
  area_terreno_m2, area_averbada_m2, area_construida_m2, cib, irpf_grupo, irpf_codigo, incra_codigo, ccir, car, modulo_fiscal_ha, georreferenciado,
  observacao, criado_em, atualizado_em)
select p.id, p.nome, 'patrimonial', false, p.classificacao, p.situacao, p.zona, p.logradouro, p.numero, p.complemento, p.bairro, p.cep, p.municipio_nome, p.uf,
  p.area_terreno_m2, p.area_averbada_m2, p.area_construida_m2, p.cib, p.irpf_grupo, p.irpf_codigo, p.incra_codigo, p.ccir, p.car, p.modulo_fiscal_ha, p.georreferenciado,
  p.observacao, p.criado_em, p.atualizado_em
from pat_imovel p where p.imovel_id is null;

-- Os que já existiam recebem só os campos novos; nome e endereço dos aluguéis ficam como estão.
update imovel i set classificacao = p.classificacao, situacao = p.situacao, zona = p.zona,
  area_terreno_m2 = p.area_terreno_m2, area_averbada_m2 = p.area_averbada_m2, area_construida_m2 = p.area_construida_m2,
  cib = p.cib, irpf_grupo = p.irpf_grupo, irpf_codigo = p.irpf_codigo, incra_codigo = p.incra_codigo, ccir = p.ccir, car = p.car,
  modulo_fiscal_ha = p.modulo_fiscal_ha, georreferenciado = p.georreferenciado, atualizado_em = now()
from pat_imovel p where p.imovel_id = i.id;

-- Inscrição de IPTU: vai para matricula_iptu, que já guarda as dos aluguéis. Quem já tem inscrições lá não recebe repetidas.
insert into matricula_iptu (imovel_id, inscricao)
select d.imovel_id, btrim(p.inscricao_iptu) from pat_imovel p join _destino d on d.pat_id = p.id
where nullif(btrim(p.inscricao_iptu), '') is not null and not exists (select 1 from matricula_iptu m where m.imovel_id = d.imovel_id);

update pat_registro r set imovel_id = d.imovel_id from _destino d where d.pat_id = r.pat_imovel_id;
update pat_titularidade t set imovel_id = d.imovel_id from _destino d where d.pat_id = t.pat_imovel_id;

-- A observação do patrimônio de um imóvel dos aluguéis fica no registro, que continua restrito.
update pat_registro r set observacao = concat_ws(E'\n', p.observacao, r.observacao)
from pat_imovel p
where p.imovel_id is not null and nullif(btrim(p.observacao), '') is not null
  and r.id = (select x.id from pat_registro x where x.pat_imovel_id = p.id order by x.numero::numeric limit 1);

do $$
begin
  if exists (select 1 from pat_registro where pat_imovel_id is not null and imovel_id is null)
    or exists (select 1 from pat_titularidade where imovel_id is null)
    or (select count(*) from _destino d join imovel i on i.id = d.imovel_id) <> (select count(*) from pat_imovel)
    or exists (select 1 from pat_imovel p where p.imovel_id is not null and nullif(btrim(p.observacao), '') is not null
               and not exists (select 1 from pat_registro r where r.pat_imovel_id = p.id)) then
    raise exception 'A união dos imóveis não fechou; nada foi alterado.';
  end if;
end $$;

drop view vw_pat_onus_vigente;
alter table pat_registro drop column pat_imovel_id;       -- leva junto a conferência antiga
alter table pat_registro add constraint pat_registro_imovel_check check (relacao = 'terceiro' or imovel_id is not null);
alter table pat_titularidade drop column pat_imovel_id;
alter table pat_titularidade alter column imovel_id set not null;
drop table pat_imovel;

create view vw_pat_onus_vigente with (security_invoker = true) as
select a.id, a.registro_id, r.imovel_id, a.tipo, a.numero, a.data, a.natureza, a.resumo, a.valor, a.moeda, a.conferido_em
from pat_ato a join pat_registro r on r.id = a.registro_id
where a.onus and a.cancelado_por_id is null;
revoke all on vw_pat_onus_vigente from anon;

-- Um imóvel com salas, contratos ou despesas não pode sair dos aluguéis.
create or replace function public.confere_nos_alugueis() returns trigger
language plpgsql set search_path = public as $$
begin
  if old.nos_alugueis and not new.nos_alugueis and (
    exists (select 1 from unidade where imovel_id = new.id) or exists (select 1 from contrato where imovel_id = new.id)
    or exists (select 1 from despesa where imovel_id = new.id)) then
    raise exception 'Este imóvel tem salas, contratos ou despesas; não pode sair dos aluguéis.';
  end if;
  return new;
end $$;
revoke execute on function public.confere_nos_alugueis() from public, anon, authenticated;
create trigger trg_confere_nos_alugueis before update of nos_alugueis on imovel
  for each row execute function public.confere_nos_alugueis();

-- O histórico de alterações passa a cobrir a tabela imovel, com a mesma restrição de leitura.
create trigger trg_audita_imovel after insert or update or delete on imovel for each row execute function public.audita();
drop policy if exists ler on auditoria;
create policy ler on auditoria for select to authenticated
  using (public.e_admin() and ((tabela not like 'pat\_%' and tabela <> 'imovel') or public.pode_ver_patrimonio()));
