-- Não gera lançamento automático quando já existe um importado ou manual
-- para o mesmo contrato, competência e conta.
create or replace function public.gerar_lancamentos(p_competencia date)
returns integer language plpgsql security invoker set search_path = public as $$
declare
  v_comp date := date_trunc('month', p_competencia)::date;
  v_count integer := 0;
  n integer;
begin
  if not public.pode_lancar() then
    raise exception 'Sem permissão para gerar lançamentos';
  end if;

  insert into lancamento (contrato_id, unidade_id, competencia, conta, valor, vencimento,
                          beneficiario_id, responsavel_id, status, origem)
  select c.id,
         (select cu.unidade_id from contrato_unidade cu join unidade u on u.id = cu.unidade_id
           where cu.contrato_id = c.id order by u.codigo limit 1),
         v_comp, cv.conta, cv.valor,
         make_date(extract(year from venc)::int, extract(month from venc)::int,
                   least(c.dia_vencimento, extract(day from (date_trunc('month', venc) + interval '1 month - 1 day'))::int)),
         c.beneficiario_id,
         (select cp.pessoa_id from contrato_parte cp where cp.contrato_id = c.id and cp.papel = 'locatario'
           order by cp.principal desc limit 1),
         'aberto', 'automatico'
  from contrato c
  cross join lateral (select (v_comp + case when c.vencimento_mes_seguinte then interval '1 month' else interval '0' end)::date as venc) d
  join lateral (
    select distinct on (conta) conta, valor from contrato_valor
    where contrato_id = c.id and vigencia_inicio <= (v_comp + interval '1 month - 1 day')::date
      and (vigencia_fim is null or vigencia_fim >= v_comp)
    order by conta, vigencia_inicio desc
  ) cv on true
  where c.status in ('ativo', 'em_desocupacao')
    and c.inicio <= (v_comp + interval '1 month - 1 day')::date
    and (c.fim is null or c.prorrogacao_automatica or c.fim >= v_comp)
    and cv.valor <> 0
    and not exists (select 1 from lancamento l where l.contrato_id = c.id and l.competencia = v_comp
                    and l.conta = cv.conta and l.status <> 'cancelado')
  on conflict do nothing;
  get diagnostics n = row_count; v_count := v_count + n;

  insert into lancamento (unidade_id, competencia, conta, valor, vencimento, beneficiario_id, status, origem, descricao)
  select u.id, v_comp, x.conta, x.valor, (v_comp + interval '1 month' + interval '9 days')::date,
         u.usuario_proprietario_id, 'rateio', 'automatico', 'Uso do proprietário'
  from unidade u
  cross join lateral (values ('CONDOMINIO', u.condominio_padrao), ('IPTU', u.iptu_mensal_padrao)) x(conta, valor)
  where u.situacao = 'uso_proprietario' and coalesce(x.valor, 0) <> 0
    and not exists (select 1 from lancamento l where l.unidade_id = u.id and l.competencia = v_comp
                    and l.conta = x.conta and l.status <> 'cancelado');
  get diagnostics n = row_count; v_count := v_count + n;
  return v_count;
end $$;
revoke execute on function public.gerar_lancamentos(date) from public, anon;
grant execute on function public.gerar_lancamentos(date) to authenticated;
