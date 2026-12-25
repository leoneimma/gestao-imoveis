-- Contrato com várias salas/apts: aluguel, condomínio e IPTU divididos pela área de cada uma.

-- 1) Geração mensal: cada valor do contrato é repartido entre as salas pela área
--    (a maior sala fica com o arredondamento, para fechar o total ao centavo).
--    Sem área cadastrada em alguma sala, tudo vai para a primeira sala, como antes.
create or replace function public.gerar_lancamentos(p_competencia date)
returns integer language plpgsql set search_path to 'public' as $function$
declare
  v_comp date := date_trunc('month', p_competencia)::date;
  v_count integer := 0;
  n integer;
begin
  if not public.pode_lancar() then
    raise exception 'Sem permissão para gerar lançamentos';
  end if;

  with base as (
    select c.id as contrato_id, cv.conta, cv.valor, c.beneficiario_id,
           make_date(extract(year from d.venc)::int, extract(month from d.venc)::int,
                     least(c.dia_vencimento, extract(day from (date_trunc('month', d.venc) + interval '1 month - 1 day'))::int)) as vencimento,
           (select cp.pessoa_id from contrato_parte cp where cp.contrato_id = c.id and cp.papel = 'locatario'
             order by cp.principal desc limit 1) as responsavel_id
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
  ),
  salas as (
    select cu.contrato_id, u.id as unidade_id, u.codigo, coalesce(u.area_total_m2, u.area_privativa_m2, 0) as area
    from contrato_unidade cu join unidade u on u.id = cu.unidade_id
  ),
  pesos as (
    select s.*,
           sum(s.area) over (partition by s.contrato_id) as area_total,
           bool_and(s.area > 0) over (partition by s.contrato_id) as todas_com_area,
           row_number() over (partition by s.contrato_id order by s.area desc, s.codigo) as ordem_area,
           row_number() over (partition by s.contrato_id order by s.codigo) as ordem_codigo
    from salas s
  ),
  partes as (
    select b.*, p.unidade_id, p.ordem_area,
           case when p.todas_com_area and p.area_total > 0 then round(b.valor * p.area / p.area_total, 2)
                when p.ordem_codigo = 1 then b.valor else 0 end as parte,
           (p.todas_com_area and p.area_total > 0) as dividido
    from base b join pesos p on p.contrato_id = b.contrato_id
  ),
  ajustadas as (
    select pt.*,
           case when pt.dividido and pt.ordem_area = 1
                then pt.valor - (sum(pt.parte) over (partition by pt.contrato_id, pt.conta) - pt.parte)
                else pt.parte end as valor_final
    from partes pt
  )
  insert into lancamento (contrato_id, unidade_id, competencia, conta, valor, vencimento,
                          beneficiario_id, responsavel_id, status, origem)
  select contrato_id, unidade_id, v_comp, conta, valor_final, vencimento, beneficiario_id, responsavel_id, 'aberto', 'automatico'
  from ajustadas where valor_final <> 0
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
end $function$;

-- 2) Contrato 301-303-2024: os lançamentos já existentes (todos na 301) passam a ser
--    divididos entre 301 e 303 pela área, junto com os pagamentos já registrados.
do $$
declare
  v_contrato uuid := (select id from contrato where codigo = '301-303-2024');
  v_301 uuid; v_303 uuid; a301 numeric; a303 numeric; w numeric;
  l record; a record; novo uuid; p301 numeric;
begin
  if v_contrato is null then return; end if;
  select u.id, coalesce(u.area_total_m2, u.area_privativa_m2) into v_301, a301
    from contrato_unidade cu join unidade u on u.id = cu.unidade_id where cu.contrato_id = v_contrato and u.codigo = '301';
  select u.id, coalesce(u.area_total_m2, u.area_privativa_m2) into v_303, a303
    from contrato_unidade cu join unidade u on u.id = cu.unidade_id where cu.contrato_id = v_contrato and u.codigo = '303';
  if v_301 is null or v_303 is null or coalesce(a301, 0) <= 0 or coalesce(a303, 0) <= 0 then
    raise exception 'Salas 301 e 303 do contrato sem área cadastrada.';
  end if;
  w := a301 / (a301 + a303);
  for l in select * from lancamento where contrato_id = v_contrato and unidade_id = v_301
             and conta in ('ALUGUEL', 'CONDOMINIO', 'IPTU')
             and not exists (select 1 from lancamento x where x.contrato_id = v_contrato and x.unidade_id = v_303
                             and x.competencia = lancamento.competencia and x.conta = lancamento.conta)
  loop
    p301 := round(l.valor * w, 2);
    update lancamento set valor = p301 where id = l.id;
    insert into lancamento (contrato_id, unidade_id, competencia, conta, descricao, valor, vencimento,
                            beneficiario_id, responsavel_id, status, origem, observacao)
    values (l.contrato_id, v_303, l.competencia, l.conta, l.descricao, l.valor - p301, l.vencimento,
            l.beneficiario_id, l.responsavel_id, l.status, l.origem, l.observacao)
    returning id into novo;
    for a in select * from pagamento_alocacao where lancamento_id = l.id loop
      update pagamento_alocacao set valor = round(a.valor * w, 2)
        where pagamento_id = a.pagamento_id and lancamento_id = l.id;
      insert into pagamento_alocacao (pagamento_id, lancamento_id, valor)
        values (a.pagamento_id, novo, a.valor - round(a.valor * w, 2));
    end loop;
  end loop;
end $$;
