-- Rateio do IPTU do prédio por área, a partir de 2027.
--
-- Regra (decidida em 19/12/2026):
-- * O IPTU do ano é a soma dos carnês (iptu_anual) do prédio. Enquanto o carnê do ano
--   não é lançado, usa-se o último ano disponível como estimativa ("em perspectiva").
-- * O total é dividido entre as salas pela área total de cada uma. A área comum
--   (diferença entre a área dos carnês e a soma das salas) fica distribuída na mesma proporção.
-- * Sala alugada: a parte vai para o contrato, em 12 parcelas mensais.
-- * Sala de uso do proprietário: a parte fica inteira com quem usa.
-- * Sala vaga ou de temporada: a parte é dividida entre os proprietários pelo percentual de cada um.
-- * O saldo entre os proprietários é acertado uma vez por ano.
--
-- Substitui a 0010, que nunca foi aplicada em produção. Correções:
-- * Contrato com várias salas: a parte mensal é dividida entre as salas pela área, como faz
--   gerar_lancamentos. Antes, cada sala recebia o valor do contrato inteiro.
-- * Operador também pode recalcular: a função apaga e regrava com permissão própria. Antes, as
--   regras de acesso ignoravam a exclusão sem avisar, e os valores ficavam repetidos.
-- * A soma das salas fecha com o total dos carnês ao centavo.

-- ---------------------------------------------------------------------
-- Resultado do rateio por sala e ano
-- ---------------------------------------------------------------------
create table if not exists rateio_iptu (
  id uuid primary key default gen_random_uuid(),
  imovel_id uuid not null references imovel(id) on delete cascade,
  ano integer not null,
  unidade_id uuid not null references unidade(id) on delete cascade,
  area_m2 numeric(10,2) not null,
  percentual numeric(9,6) not null,            -- fração do IPTU total (0 a 1)
  valor_anual numeric(12,2) not null,
  valor_mensal numeric(12,2) not null,
  grupo text not null check (grupo in ('alugada', 'uso_proprietario', 'proprietarios')),
  contrato_id uuid references contrato(id) on delete set null,
  responsavel_id uuid references proprietario(id), -- só para uso do proprietário
  ano_referencia integer not null,             -- ano dos carnês usados no cálculo
  estimado boolean not null default false,     -- true quando ano_referencia <> ano
  calculado_em timestamptz not null default now(),
  unique (imovel_id, ano, unidade_id)
);
create index if not exists rateio_iptu_ano on rateio_iptu(imovel_id, ano);

-- Quitações do saldo anual entre proprietários
create table if not exists acerto_proprietario (
  id uuid primary key default gen_random_uuid(),
  imovel_id uuid not null references imovel(id) on delete cascade,
  ano integer not null,
  conta text not null default 'IPTU' references tipo_conta(codigo),
  de_proprietario_id uuid not null references proprietario(id),
  para_proprietario_id uuid not null references proprietario(id),
  valor numeric(12,2) not null check (valor > 0),
  data date not null,
  observacao text,
  criado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now(),
  check (de_proprietario_id <> para_proprietario_id)
);

alter table rateio_iptu enable row level security;
alter table acerto_proprietario enable row level security;
do $$
declare t text;
begin
  foreach t in array array['rateio_iptu', 'acerto_proprietario'] loop
    execute format('drop policy if exists ler on %I', t);
    execute format('drop policy if exists gravar on %I', t);
    execute format('drop policy if exists alterar on %I', t);
    execute format('drop policy if exists excluir on %I', t);
    execute format('create policy ler on %I for select to authenticated using (public.pode_ler())', t);
    execute format('create policy gravar on %I for insert to authenticated with check (public.pode_lancar())', t);
    execute format('create policy alterar on %I for update to authenticated using (public.pode_lancar()) with check (public.pode_lancar())', t);
    execute format('create policy excluir on %I for delete to authenticated using (public.pode_lancar())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Vencimento de um lançamento do contrato numa competência
-- ---------------------------------------------------------------------
create or replace function public.vencimento_contrato(p_contrato uuid, p_comp date)
returns date language sql stable set search_path = public as $$
  select make_date(extract(year from v)::int, extract(month from v)::int,
                   least(c.dia_vencimento, extract(day from (date_trunc('month', v) + interval '1 month - 1 day'))::int))
  from contrato c
  cross join lateral (select (p_comp + case when c.vencimento_mes_seguinte then interval '1 month' else interval '0' end)::date as v) d
  where c.id = p_contrato
$$;

-- ---------------------------------------------------------------------
-- Rateio do IPTU de um ano: calcula, grava e aplica nos contratos
-- ---------------------------------------------------------------------
create or replace function public.ratear_iptu(p_imovel uuid, p_ano integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_ini date := make_date(p_ano, 1, 1);
  v_fim date := make_date(p_ano, 12, 31);
  v_ref integer;
  v_total numeric;
  v_base numeric;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_comp_dif date;
  r record;
  v_contratos integer := 0;
  v_atualizados integer := 0;
  v_diferencas integer := 0;
  n integer;
  v_prox date;
begin
  if not public.pode_lancar() then
    raise exception 'Sem permissão para ratear o IPTU';
  end if;
  -- a função não passa pelas regras de acesso das tabelas; confere aqui se a pessoa vê o imóvel
  if not exists (select 1 from imovel i where i.id = p_imovel and (i.nos_alugueis or public.pode_ver_patrimonio())) then
    raise exception 'Imóvel não encontrado.';
  end if;
  if p_ano < 2027 then
    raise exception 'O rateio do IPTU por área vale a partir de 2027.';
  end if;

  -- carnês do ano; se ainda não houver, o último ano anterior (estimativa)
  select max(a.ano) into v_ref
  from iptu_anual a join matricula_iptu m on m.id = a.matricula_id
  where m.imovel_id = p_imovel and a.ano <= p_ano;
  if v_ref is null then
    raise exception 'Não há valor de IPTU lançado para este imóvel.';
  end if;

  select sum(a.valor_anual) into v_total
  from iptu_anual a join matricula_iptu m on m.id = a.matricula_id
  where m.imovel_id = p_imovel and a.ano = v_ref;

  select sum(coalesce(area_total_m2, area_privativa_m2, 0)) into v_base
  from unidade where imovel_id = p_imovel;
  if coalesce(v_base, 0) = 0 then
    raise exception 'As salas deste imóvel não têm área cadastrada.';
  end if;

  -- 1) rateio por sala
  delete from rateio_iptu where imovel_id = p_imovel and ano = p_ano;

  insert into rateio_iptu (imovel_id, ano, unidade_id, area_m2, percentual, valor_anual, valor_mensal,
                           grupo, contrato_id, responsavel_id, ano_referencia, estimado)
  select p_imovel, p_ano, u.id, x.area, x.area / v_base,
         round(v_total * x.area / v_base, 2),
         round(v_total * x.area / v_base / 12, 2),
         case when ct.id is not null then 'alugada'
              when u.situacao = 'uso_proprietario' and u.usuario_proprietario_id is not null then 'uso_proprietario'
              else 'proprietarios' end,
         ct.id,
         case when ct.id is null and u.situacao = 'uso_proprietario' then u.usuario_proprietario_id end,
         v_ref, v_ref <> p_ano
  from unidade u
  cross join lateral (select coalesce(u.area_total_m2, u.area_privativa_m2, 0)::numeric as area) x
  left join lateral (
    select c.id from contrato_unidade cu join contrato c on c.id = cu.contrato_id
    where cu.unidade_id = u.id and c.status in ('ativo', 'em_desocupacao')
      and c.inicio <= v_fim and (c.fim is null or c.prorrogacao_automatica or c.fim >= v_ini)
    order by c.inicio desc limit 1
  ) ct on true
  where u.imovel_id = p_imovel;

  -- arredondamento: a maior sala fica com a diferença, para fechar com os carnês
  update rateio_iptu x set valor_anual = x.valor_anual + v_total - (select sum(valor_anual) from rateio_iptu where imovel_id = p_imovel and ano = p_ano)
  where x.id = (select id from rateio_iptu where imovel_id = p_imovel and ano = p_ano order by area_m2 desc, unidade_id limit 1);

  -- valor padrão da sala (usado nas salas de uso do proprietário)
  if p_ano >= extract(year from v_hoje) then
    update unidade u set iptu_mensal_padrao = r2.valor_mensal
    from rateio_iptu r2
    where r2.imovel_id = p_imovel and r2.ano = p_ano and r2.unidade_id = u.id
      and not exists (select 1 from rateio_iptu r3 where r3.imovel_id = p_imovel and r3.ano > p_ano);
  end if;

  -- competência onde entram as diferenças de meses já pagos
  v_comp_dif := greatest(v_ini, date_trunc('month', v_hoje)::date);
  if v_comp_dif > make_date(p_ano, 12, 1) then
    v_comp_dif := date_trunc('month', v_hoje)::date;
  end if;

  -- 2) aplica em cada contrato (soma das salas do contrato)
  for r in
    select contrato_id, round(v_total * sum(area_m2) / v_base / 12, 2) as mensal
    from rateio_iptu where imovel_id = p_imovel and ano = p_ano and contrato_id is not null
    group by contrato_id
  loop
    v_contratos := v_contratos + 1;

    -- valores de IPTU do contrato: troca o do ano pelo rateio
    delete from contrato_valor
    where contrato_id = r.contrato_id and conta = 'IPTU' and vigencia_inicio between v_ini and v_fim;

    update contrato_valor set vigencia_fim = v_ini - 1
    where contrato_id = r.contrato_id and conta = 'IPTU' and vigencia_inicio < v_ini
      and (vigencia_fim is null or vigencia_fim >= v_ini);

    select min(vigencia_inicio) into v_prox
    from contrato_valor where contrato_id = r.contrato_id and conta = 'IPTU' and vigencia_inicio > v_fim;

    insert into contrato_valor (contrato_id, conta, valor, vigencia_inicio, vigencia_fim, motivo, observacao)
    select r.contrato_id, 'IPTU', r.mensal, greatest(v_ini, c.inicio), v_prox - 1, 'rateio_iptu',
           format('IPTU %s rateado por área%s', p_ano,
                  case when v_ref <> p_ano then format(' (estimativa com o IPTU %s)', v_ref) else '' end)
    from contrato c where c.id = r.contrato_id;

    -- quanto cabe a cada lançamento do ano: a parcela do mês é dividida pela área das salas
    -- lançadas naquele mês, e a maior sala fica com o arredondamento
    drop table if exists _iptu_alvo;
    create temp table _iptu_alvo on commit drop as
    with l as (
      select l.id, l.unidade_id, l.competencia, l.valor, l.status,
             coalesce(u.area_total_m2, u.area_privativa_m2, 0)
               / count(*) over (partition by l.competencia, l.unidade_id) as peso,
             exists (select 1 from pagamento_alocacao a where a.lancamento_id = l.id) as pago
      from lancamento l left join unidade u on u.id = l.unidade_id
      where l.contrato_id = r.contrato_id and l.conta = 'IPTU'
        and l.competencia between v_ini and v_fim
        and l.status not in ('cancelado', 'rateio')
        and l.descricao is distinct from format('Diferença do IPTU %s', p_ano)
    ), p as (
      select l.*, sum(peso) over (partition by competencia) as total,
             count(*) over (partition by competencia) as qtd,
             row_number() over (partition by competencia order by peso desc, id) as ordem
      from l
    ), d as (
      select p.*, round(r.mensal * case when total > 0 then peso / total else 1.0 / qtd end, 2) as parte from p
    )
    select id, unidade_id, valor, status, pago,
           case when ordem = 1 then r.mensal - (sum(parte) over (partition by competencia) - parte) else parte end as alvo
    from d;

    -- lançamentos já gerados no ano e ainda sem pagamento: novo valor
    update lancamento l set valor = x.alvo,
           observacao = format('IPTU %s rateado por área%s', p_ano,
                               case when v_ref <> p_ano then format(' (estimativa com o IPTU %s)', v_ref) else '' end)
    from _iptu_alvo x
    where x.id = l.id and not x.pago and x.status <> 'isento' and l.valor <> x.alvo;
    get diagnostics n = row_count; v_atualizados := v_atualizados + n;

    -- meses já pagos com o valor antigo: a diferença de cada sala vai num lançamento à parte
    delete from lancamento l
    where l.contrato_id = r.contrato_id and l.conta = 'IPTU' and l.origem = 'manual'
      and l.descricao = format('Diferença do IPTU %s', p_ano)
      and not exists (select 1 from pagamento_alocacao a where a.lancamento_id = l.id);

    insert into lancamento (contrato_id, unidade_id, competencia, conta, descricao, valor, vencimento,
                            beneficiario_id, responsavel_id, status, origem, observacao)
    select c.id, d.unidade_id, m.comp, 'IPTU', format('Diferença do IPTU %s', p_ano), sum(d.dif),
           public.vencimento_contrato(c.id, m.comp),
           c.beneficiario_id,
           (select cp.pessoa_id from contrato_parte cp where cp.contrato_id = c.id and cp.papel = 'locatario'
             order by cp.principal desc limit 1),
           'aberto', 'manual', 'Meses já pagos com o valor anterior do IPTU'
    from contrato c
    cross join lateral (
      select x.unidade_id, x.alvo - x.valor as dif from _iptu_alvo x where x.pago and x.status <> 'isento'
      union all
      -- diferenças que já foram pagas
      select l.unidade_id, -l.valor from lancamento l
      where l.contrato_id = c.id and l.conta = 'IPTU' and l.status <> 'cancelado'
        and l.descricao = format('Diferença do IPTU %s', p_ano)
    ) d
    -- entra no último mês já gerado: num mês ainda não gerado, impediria a criação do IPTU dele
    cross join lateral (
      select max(l.competencia) as comp from lancamento l
      where l.contrato_id = c.id and l.conta = 'IPTU' and l.status <> 'cancelado' and l.competencia <= v_comp_dif
    ) m
    where c.id = r.contrato_id and m.comp is not null
    group by c.id, d.unidade_id, m.comp
    having abs(sum(d.dif)) >= 0.01;
    get diagnostics n = row_count; v_diferencas := v_diferencas + n;
  end loop;

  -- 3) salas de uso do proprietário: lançamentos de rateio ainda não pagos
  update lancamento l set valor = r2.valor_mensal
  from rateio_iptu r2
  where r2.imovel_id = p_imovel and r2.ano = p_ano and r2.grupo = 'uso_proprietario'
    and l.unidade_id = r2.unidade_id and l.contrato_id is null and l.conta = 'IPTU'
    and l.competencia between v_ini and v_fim and l.status = 'rateio';

  return jsonb_build_object(
    'ano', p_ano, 'ano_referencia', v_ref, 'estimado', v_ref <> p_ano,
    'total', v_total, 'area_base', v_base,
    'contratos', v_contratos, 'lancamentos_atualizados', v_atualizados, 'diferencas', v_diferencas);
end $$;

-- ---------------------------------------------------------------------
-- Acerto anual do IPTU entre os proprietários
-- ---------------------------------------------------------------------
-- pago:        o que cada um pagou dos carnês do ano (despesas da classe IPTU)
-- recebido:    o que os inquilinos pagaram de IPTU no ano, repartido na proporção do que cada um pagou
-- cabe:        salas de uso próprio + percentual do restante (salas vagas, temporada e o que os
--              inquilinos deixaram de pagar)
-- saldo:       (pago - recebido) - cabe - quitações feitas + quitações recebidas;
--              positivo = tem a receber, negativo = deve
create or replace function public.acerto_iptu(p_imovel uuid, p_ano integer)
returns table (proprietario_id uuid, nome text, percentual numeric, pago numeric, recebido numeric,
               uso_proprio numeric, cabe numeric, quitado numeric, saldo numeric)
language plpgsql stable security invoker set search_path = public as $$
declare
  v_pago_total numeric;
  v_carne numeric;
  v_recebido numeric;
  v_uso numeric;
begin
  select coalesce(sum(d.valor), 0) into v_pago_total
  from despesa d
  where d.imovel_id = p_imovel and d.classe = 'IPTU'
    and extract(year from coalesce(d.competencia, d.data)) = p_ano;

  select coalesce(sum(valor_anual), 0) into v_carne
  from rateio_iptu where imovel_id = p_imovel and ano = p_ano;
  if v_pago_total > 0 then v_carne := v_pago_total; end if;

  select coalesce(sum(a.valor), 0) into v_recebido
  from lancamento l join pagamento_alocacao a on a.lancamento_id = l.id
  join contrato c on c.id = l.contrato_id
  where c.imovel_id = p_imovel and l.conta = 'IPTU'
    and l.competencia between make_date(p_ano, 1, 1) and make_date(p_ano, 12, 1);

  select coalesce(sum(valor_anual), 0) into v_uso
  from rateio_iptu where imovel_id = p_imovel and ano = p_ano and grupo = 'uso_proprietario';

  return query
  with p as (
    select ip.proprietario_id as id, pe.nome, ip.percentual / 100 as pct,
           coalesce((select sum(d.valor) from despesa d
                     where d.imovel_id = p_imovel and d.classe = 'IPTU' and d.pagador_id = ip.proprietario_id
                       and extract(year from coalesce(d.competencia, d.data)) = p_ano), 0) as pago,
           coalesce((select sum(d.valor) from despesa d
                     where d.imovel_id = p_imovel and d.classe = 'IPTU' and d.pagador_id is null
                       and extract(year from coalesce(d.competencia, d.data)) = p_ano), 0) * ip.percentual / 100 as pago_sem_dono,
           coalesce((select sum(r.valor_anual) from rateio_iptu r
                     where r.imovel_id = p_imovel and r.ano = p_ano and r.grupo = 'uso_proprietario'
                       and r.responsavel_id = ip.proprietario_id), 0) as uso,
           coalesce((select sum(q.valor) from acerto_proprietario q
                     where q.imovel_id = p_imovel and q.ano = p_ano and q.conta = 'IPTU'
                       and q.de_proprietario_id = ip.proprietario_id), 0)
         - coalesce((select sum(q.valor) from acerto_proprietario q
                     where q.imovel_id = p_imovel and q.ano = p_ano and q.conta = 'IPTU'
                       and q.para_proprietario_id = ip.proprietario_id), 0) as quit
    from imovel_proprietario ip
    join proprietario pr on pr.id = ip.proprietario_id
    join pessoa pe on pe.id = pr.pessoa_id
    where ip.imovel_id = p_imovel
  ), c as (
    select p.*, p.pago + p.pago_sem_dono as pago_tot,
           case when v_pago_total > 0 then v_recebido * (p.pago + p.pago_sem_dono) / v_pago_total
                else v_recebido * p.pct end as receb,
           p.uso + p.pct * (v_carne - v_recebido - v_uso) as cabe_
    from p
  )
  select c.id, c.nome, round(c.pct * 100, 3), round(c.pago_tot, 2), round(c.receb, 2), round(c.uso, 2),
         round(c.cabe_, 2), round(c.quit, 2),
         round(c.pago_tot - c.receb - c.cabe_ + c.quit, 2)
  from c order by c.pct desc;
end $$;

revoke execute on function public.ratear_iptu(uuid, integer) from public, anon;
grant execute on function public.ratear_iptu(uuid, integer) to authenticated;
revoke execute on function public.acerto_iptu(uuid, integer) from public, anon;
grant execute on function public.acerto_iptu(uuid, integer) to authenticated;
revoke execute on function public.vencimento_contrato(uuid, date) from public, anon;
grant execute on function public.vencimento_contrato(uuid, date) to authenticated;
