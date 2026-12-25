-- "imovel" é a edificação (prédio) e "unidade" é a sala.
-- 1) Um contrato só pode abranger salas da sua própria edificação.
create or replace function public.confere_edificacao_contrato() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_table_name = 'contrato_unidade' then
    if exists (select 1 from contrato c join unidade u on u.id = new.unidade_id
               where c.id = new.contrato_id and u.imovel_id <> c.imovel_id) then
      raise exception 'A sala escolhida é de outra edificação. Um contrato só pode ter salas da mesma edificação.';
    end if;
  elsif new.imovel_id is distinct from old.imovel_id then
    if exists (select 1 from contrato_unidade cu join unidade u on u.id = cu.unidade_id
               where cu.contrato_id = new.id and u.imovel_id <> new.imovel_id) then
      raise exception 'O contrato tem salas de outra edificação. Ajuste as salas antes de trocar a edificação.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_confere_edificacao on contrato_unidade;
create trigger trg_confere_edificacao before insert or update on contrato_unidade
for each row execute function public.confere_edificacao_contrato();
drop trigger if exists trg_confere_edificacao on contrato;
create trigger trg_confere_edificacao before update of imovel_id on contrato
for each row execute function public.confere_edificacao_contrato();

-- 2) A visão de saldos passa a trazer a edificação de cada lançamento.
create or replace view vw_lancamento_saldo with (security_invoker = true) as
select l.*,
       coalesce(a.pago, 0)::numeric(12,2) as valor_pago,
       (l.valor - coalesce(a.pago, 0))::numeric(12,2) as saldo,
       case
         when l.status in ('isento', 'rateio', 'cancelado') then l.status
         when coalesce(a.pago, 0) >= l.valor then 'pago'::status_lancamento
         when coalesce(a.pago, 0) > 0 then 'parcial'::status_lancamento
         else 'aberto'::status_lancamento
       end as situacao,
       u.codigo as unidade_codigo,
       c.codigo as contrato_codigo,
       coalesce(u.imovel_id, c.imovel_id) as imovel_id,
       i.nome as imovel_nome
from lancamento l
left join (select lancamento_id, sum(valor) pago from pagamento_alocacao group by 1) a
  on a.lancamento_id = l.id
left join unidade u on u.id = l.unidade_id
left join contrato c on c.id = l.contrato_id
left join imovel i on i.id = coalesce(u.imovel_id, c.imovel_id);
