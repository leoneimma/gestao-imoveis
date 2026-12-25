-- Imóvel em uma só tabela, passo 1 de 2: "imovel" ganha os campos do patrimônio.
-- Só acrescenta; as telas antigas continuam funcionando. O passo 2 (0019) move os dados e apaga pat_imovel.

alter table imovel
  add column nos_alugueis boolean not null default true,   -- aparece em contratos, lançamentos, despesas e rateios
  add column classificacao text
    check (classificacao in ('apartamento','casa','terreno','terra_nua','sala','predio','construcao','outro')),
  add column situacao text not null default 'proprio'
    check (situacao in ('proprio','vendido','em_inventario','em_regularizacao')),
  add column zona text not null default 'urbana' check (zona in ('urbana','rural')),
  add column area_terreno_m2 numeric(14,2) check (area_terreno_m2 >= 0),
  add column area_averbada_m2 numeric(14,2) check (area_averbada_m2 >= 0),
  add column area_construida_m2 numeric(14,2) check (area_construida_m2 >= 0),
  add column cib text,
  add column irpf_grupo text,
  add column irpf_codigo text,
  add column incra_codigo text,
  add column ccir text,
  add column car text,
  add column modulo_fiscal_ha numeric(10,4),
  add column georreferenciado boolean,
  add column atualizado_em timestamptz not null default now();

-- Quem não tem "ver patrimônio" continua vendo só os imóveis dos aluguéis.
drop policy ler on imovel;
create policy ler on imovel for select to authenticated
  using (public.pode_ler() and (nos_alugueis or (select public.pode_ver_patrimonio())));
drop policy alterar on imovel;
create policy alterar on imovel for update to authenticated
  using (public.e_admin() and (nos_alugueis or (select public.pode_ver_patrimonio())))
  with check (public.e_admin() and (nos_alugueis or (select public.pode_ver_patrimonio())));
drop policy excluir on imovel;
create policy excluir on imovel for delete to authenticated
  using (public.e_admin() and (nos_alugueis or (select public.pode_ver_patrimonio())));

-- Inscrições de IPTU, valores anuais e percentuais seguem o imóvel (a consulta a "imovel" já aplica a regra acima).
drop policy ler on matricula_iptu;
create policy ler on matricula_iptu for select to authenticated
  using (public.pode_ler() and exists (select 1 from imovel i where i.id = imovel_id));
drop policy ler on iptu_anual;
create policy ler on iptu_anual for select to authenticated
  using (public.pode_ler() and exists (select 1 from matricula_iptu m where m.id = matricula_id));
drop policy ler on imovel_proprietario;
create policy ler on imovel_proprietario for select to authenticated
  using (public.pode_ler() and exists (select 1 from imovel i where i.id = imovel_id));

alter table pat_registro add column imovel_id uuid references imovel(id) on delete restrict;
alter table pat_titularidade add column imovel_id uuid references imovel(id) on delete restrict;
create index pat_registro_imovel_id_idx on pat_registro (imovel_id);
create index pat_titularidade_imovel_id_idx on pat_titularidade (imovel_id);

create or replace view vw_pat_onus_vigente with (security_invoker = true) as
select a.id, a.registro_id, r.pat_imovel_id, a.tipo, a.numero, a.data, a.natureza, a.resumo, a.valor, a.moeda, a.conferido_em, r.imovel_id
from pat_ato a join pat_registro r on r.id = a.registro_id
where a.onus and a.cancelado_por_id is null;
