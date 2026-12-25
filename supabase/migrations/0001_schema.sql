-- =====================================================================
-- Gestão de Imóveis: modelo de dados inicial
-- Cadastros, contratos, financeiro, reajustes, cobranças e documentos.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type papel_usuario as enum ('admin', 'operador', 'leitor');
create type tipo_pessoa as enum ('PF', 'PJ');
create type situacao_unidade as enum ('alugada', 'vaga', 'uso_proprietario', 'temporada', 'reforma');
create type status_contrato as enum ('minuta', 'ativo', 'em_desocupacao', 'encerrado');
create type papel_parte as enum ('locatario', 'fiador', 'contato_cobranca', 'testemunha', 'procurador');
create type criterio_reajuste as enum ('maior', 'media', 'unico');
create type status_reajuste as enum ('calculado', 'comunicado', 'aplicado', 'dispensado');
create type status_lancamento as enum ('aberto', 'parcial', 'pago', 'isento', 'rateio', 'cancelado');
create type meio_pagamento as enum ('pix', 'ted', 'deposito', 'boleto', 'dinheiro', 'imobiliaria', 'outro');
create type canal_cobranca as enum ('whatsapp', 'email');
create type tipo_garantia as enum ('caucao', 'fiador', 'imovel', 'seguro', 'titulo');

-- ---------------------------------------------------------------------
-- Usuários e permissões
-- ---------------------------------------------------------------------
-- Lista de e-mails autorizados e seus papéis. Quem não estiver aqui
-- consegue autenticar mas não enxerga nenhum dado.
create table usuario_autorizado (
  email text primary key check (email = lower(email)),
  papel papel_usuario not null,
  nome text,
  criado_em timestamptz not null default now()
);

create table perfil (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  nome text,
  papel papel_usuario,
  pessoa_id uuid,
  criado_em timestamptz not null default now()
);

create or replace function public.papel_atual() returns papel_usuario
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select p.papel from perfil p where p.id = auth.uid()),
    (select u.papel from usuario_autorizado u
      where u.email = lower(coalesce(auth.jwt() ->> 'email', '')))
  );
$$;

create or replace function public.pode_ler() returns boolean
language sql stable as $$ select public.papel_atual() is not null $$;

create or replace function public.pode_lancar() returns boolean
language sql stable as $$ select public.papel_atual() in ('admin', 'operador') $$;

create or replace function public.e_admin() returns boolean
language sql stable as $$ select public.papel_atual() = 'admin' $$;

-- Cria o perfil ao primeiro login, com o papel vindo da lista autorizada.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfil (id, email, nome, papel)
  select new.id, lower(new.email), u.nome, u.papel
  from (select 1) x
  left join usuario_autorizado u on u.email = lower(new.email)
  on conflict (id) do nothing;
  return new;
end $$;

create trigger trg_novo_usuario after insert on auth.users
for each row execute function public.novo_usuario();

-- Mantém o perfil sincronizado se o admin mudar o papel na lista.
create or replace function public.sincroniza_papel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update perfil set papel = new.papel, nome = coalesce(new.nome, nome)
  where email = new.email;
  return new;
end $$;

create trigger trg_sincroniza_papel after insert or update on usuario_autorizado
for each row execute function public.sincroniza_papel();

-- ---------------------------------------------------------------------
-- Cadastros
-- ---------------------------------------------------------------------
create table municipio (
  codigo_ibge integer primary key,
  nome text not null,
  uf char(2) not null
);

create table pessoa (
  id uuid primary key default gen_random_uuid(),
  tipo tipo_pessoa not null default 'PF',
  nome text not null,
  nome_curto text,               -- usado na saudação das cobranças
  documento text,                -- CPF/CNPJ (somente dígitos)
  rg text,
  nacionalidade text default 'brasileira',
  profissao text,
  estado_civil text,
  email text,
  whatsapp text,                 -- formato E.164, ex.: +5555999998888
  telefone text,
  cep text,
  logradouro text,
  numero text,
  complemento text,
  bairro text,
  municipio_ibge integer references municipio(codigo_ibge),
  municipio_nome text,
  uf char(2),
  observacao text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index pessoa_documento_uk on pessoa(documento) where documento is not null and documento <> '';

alter table perfil add constraint perfil_pessoa_fk foreign key (pessoa_id) references pessoa(id) on delete set null;

create table conta_bancaria (
  id uuid primary key default gen_random_uuid(),
  titular_id uuid not null references pessoa(id) on delete cascade,
  banco text not null,
  agencia text,
  conta text,
  chave_pix text,
  descricao text,
  ativa boolean not null default true
);

create table proprietario (
  id uuid primary key default gen_random_uuid(),
  pessoa_id uuid not null unique references pessoa(id),
  conta_padrao_id uuid references conta_bancaria(id),
  ativo boolean not null default true
);

create table imovel (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text not null default 'comercial',
  cep text,
  logradouro text,
  numero text,
  complemento text,
  bairro text,
  municipio_ibge integer references municipio(codigo_ibge),
  municipio_nome text,
  uf char(2),
  observacao text,
  criado_em timestamptz not null default now()
);

create table imovel_proprietario (
  imovel_id uuid not null references imovel(id) on delete cascade,
  proprietario_id uuid not null references proprietario(id),
  percentual numeric(6,3) not null check (percentual > 0 and percentual <= 100),
  primary key (imovel_id, proprietario_id)
);

create table matricula_iptu (
  id uuid primary key default gen_random_uuid(),
  imovel_id uuid not null references imovel(id) on delete cascade,
  inscricao text not null,
  descricao text,
  area_m2 numeric(10,2),
  unique (imovel_id, inscricao)
);

create table iptu_anual (
  id uuid primary key default gen_random_uuid(),
  matricula_id uuid not null references matricula_iptu(id) on delete cascade,
  ano integer not null,
  valor_anual numeric(12,2) not null,
  parcelas integer not null default 12,
  unique (matricula_id, ano)
);

create table unidade (
  id uuid primary key default gen_random_uuid(),
  imovel_id uuid not null references imovel(id) on delete cascade,
  codigo text not null,                 -- 101, 302A, 302B...
  andar integer,
  area_privativa_m2 numeric(10,2),
  area_sacada_m2 numeric(10,2),
  area_banheiro_m2 numeric(10,2),
  area_total_m2 numeric(10,2),
  matricula_id uuid references matricula_iptu(id),
  situacao situacao_unidade not null default 'vaga',
  usuario_proprietario_id uuid references proprietario(id), -- p/ uso do proprietário ou temporada
  condominio_padrao numeric(12,2),
  iptu_mensal_padrao numeric(12,2),
  aluguel_referencia numeric(12,2),
  medidor_rge text,
  codigo_rge text,
  codigo_corsan text,
  observacao text,
  unique (imovel_id, codigo)
);

create table indice (
  codigo text primary key,              -- IGPM, IPCA, INPC, IVAR, IPCFIPE, IPCBR
  nome text not null,
  serie_sgs integer,                    -- série no SGS do Banco Central
  fonte text not null default 'BCB-SGS',
  observacao text
);

create table indice_valor (
  indice text not null references indice(codigo),
  competencia date not null check (extract(day from competencia) = 1),
  variacao numeric(10,4) not null,      -- % no mês
  fonte text not null,
  coletado_em timestamptz not null default now(),
  primary key (indice, competencia)
);

create table tipo_conta (
  codigo text primary key,
  nome text not null,
  natureza text not null check (natureza in ('receita', 'encargo', 'garantia', 'ajuste')),
  ordem integer not null default 100
);

-- ---------------------------------------------------------------------
-- Contratos
-- ---------------------------------------------------------------------
create table contrato (
  id uuid primary key default gen_random_uuid(),
  codigo text unique,                       -- identificador amigável
  imovel_id uuid not null references imovel(id),
  locador_id uuid not null references proprietario(id),     -- locador formal
  beneficiario_id uuid not null references proprietario(id),-- quem recebe e declara
  administradora_id uuid references pessoa(id),             -- imobiliária
  taxa_administracao_pct numeric(6,3),
  finalidade text default 'comercial',
  status status_contrato not null default 'minuta',
  data_assinatura date,
  inicio date not null,
  prazo_meses integer,
  fim date,
  prorrogacao_automatica boolean not null default true,
  dia_vencimento integer not null default 10 check (dia_vencimento between 1 and 31),
  vencimento_mes_seguinte boolean not null default true,
  -- regras
  indices text[] not null default '{IGPM,IPCA}',
  criterio_reajuste criterio_reajuste not null default 'maior',
  mes_base_reajuste integer check (mes_base_reajuste between 1 and 12),
  periodicidade_reajuste_meses integer not null default 12,
  reajuste_negativo boolean not null default false,
  multa_atraso_pct numeric(6,3) not null default 5,
  juros_mes_pct numeric(6,3) not null default 1,
  juros_compostos boolean not null default true,
  indice_correcao text references indice(codigo) default 'IPCA',
  multa_rescisoria_alugueis numeric(6,2) default 2,
  aviso_previo_dias integer default 30,
  conta_recebimento_id uuid references conta_bancaria(id),
  arquivo_assinado text,                     -- caminho no Storage
  observacao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table contrato_unidade (
  contrato_id uuid not null references contrato(id) on delete cascade,
  unidade_id uuid not null references unidade(id),
  primary key (contrato_id, unidade_id)
);

create table contrato_parte (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references contrato(id) on delete cascade,
  pessoa_id uuid not null references pessoa(id),
  papel papel_parte not null,
  principal boolean not null default false,
  unique (contrato_id, pessoa_id, papel)
);

create table contrato_valor (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references contrato(id) on delete cascade,
  conta text not null references tipo_conta(codigo),
  valor numeric(12,2) not null,
  vigencia_inicio date not null,
  vigencia_fim date,
  motivo text not null default 'inicial',   -- inicial, desconto, reajuste, acordo
  reajuste_id uuid,
  observacao text,
  check (vigencia_fim is null or vigencia_fim >= vigencia_inicio)
);
create index contrato_valor_vig on contrato_valor(contrato_id, conta, vigencia_inicio);

create table contrato_evento (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references contrato(id) on delete cascade,
  tipo text not null,          -- aditivo, rescisao_parcial, notificacao, vistoria, entrega_chaves
  data date not null,
  descricao text,
  anexo text,
  criado_em timestamptz not null default now()
);

create table garantia (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references contrato(id) on delete cascade,
  tipo tipo_garantia not null,
  valor numeric(12,2),
  data_deposito date,
  indice_correcao text,          -- ex.: poupança
  conta_id uuid references conta_bancaria(id),
  pessoa_id uuid references pessoa(id), -- fiador
  descricao text,
  devolvida_em date,
  valor_devolvido numeric(12,2)
);

create table reajuste (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references contrato(id) on delete cascade,
  data_base date not null,
  janela_inicio date not null,
  janela_fim date not null,
  apuracao jsonb not null default '{}'::jsonb, -- {"IGPM": 3.21, "IPCA": 4.5}
  indice_aplicado text,
  percentual numeric(10,4) not null,
  valor_anterior numeric(12,2) not null,
  valor_novo numeric(12,2) not null,
  status status_reajuste not null default 'calculado',
  comunicado_em date,
  aplicado_em date,
  observacao text,
  criado_em timestamptz not null default now(),
  unique (contrato_id, data_base)
);
alter table contrato_valor add constraint contrato_valor_reajuste_fk
  foreign key (reajuste_id) references reajuste(id) on delete set null;

-- ---------------------------------------------------------------------
-- Financeiro
-- ---------------------------------------------------------------------
create table lancamento (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid references contrato(id),
  unidade_id uuid references unidade(id),
  competencia date not null check (extract(day from competencia) = 1),
  conta text not null references tipo_conta(codigo),
  descricao text,
  valor numeric(12,2) not null,
  vencimento date not null,
  beneficiario_id uuid references proprietario(id),
  responsavel_id uuid references pessoa(id),  -- quem deve pagar
  status status_lancamento not null default 'aberto',
  origem text not null default 'manual' check (origem in ('automatico', 'manual', 'importado')),
  observacao text,
  criado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now()
);
create unique index lancamento_auto_uk on lancamento(contrato_id, unidade_id, competencia, conta)
  where origem = 'automatico';
create index lancamento_comp on lancamento(competencia);

create table pagamento (
  id uuid primary key default gen_random_uuid(),
  pagador_id uuid references pessoa(id),
  data date not null,
  valor numeric(12,2) not null check (valor > 0),        -- valor bruto quitado
  valor_retido numeric(12,2) not null default 0,         -- taxa retida pela imobiliária
  conta_destino_id uuid references conta_bancaria(id),
  meio meio_pagamento not null default 'pix',
  comprovante text,
  observacao text,
  criado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now()
);

create table pagamento_alocacao (
  pagamento_id uuid not null references pagamento(id) on delete cascade,
  lancamento_id uuid not null references lancamento(id) on delete cascade,
  valor numeric(12,2) not null check (valor > 0),
  primary key (pagamento_id, lancamento_id)
);

create table encargo_atraso (
  id uuid primary key default gen_random_uuid(),
  lancamento_id uuid not null references lancamento(id) on delete cascade,
  data_calculo date not null,
  correcao numeric(12,2) not null default 0,
  juros numeric(12,2) not null default 0,
  multa numeric(12,2) not null default 0,
  memoria jsonb
);

create table reserva_temporada (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid not null references unidade(id),
  plataforma text default 'Airbnb',
  hospede text,
  checkin date not null,
  checkout date not null,
  valor_bruto numeric(12,2) not null,
  taxas numeric(12,2) not null default 0,
  data_recebimento date,
  observacao text,
  criado_em timestamptz not null default now()
);

create table classe_despesa (
  codigo text primary key,
  nome text not null
);

create table despesa (
  id uuid primary key default gen_random_uuid(),
  imovel_id uuid not null references imovel(id),
  unidade_id uuid references unidade(id),
  contrato_id uuid references contrato(id),     -- ex.: taxa de administração
  data date not null,
  competencia date,
  classe text not null references classe_despesa(codigo),
  historico text not null,
  fornecedor text,
  documento text,
  valor numeric(12,2) not null,
  pagador_id uuid references proprietario(id),
  meio meio_pagamento,
  comprovante text,
  rateavel boolean not null default false,
  pagamento_id uuid references pagamento(id) on delete set null, -- retenção vinculada
  criado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now()
);

create table despesa_rateio (
  despesa_id uuid not null references despesa(id) on delete cascade,
  unidade_id uuid not null references unidade(id),
  valor numeric(12,2) not null,
  primary key (despesa_id, unidade_id)
);

create table leitura_consumo (
  id uuid primary key default gen_random_uuid(),
  unidade_id uuid references unidade(id),
  medidor text,
  tipo text not null check (tipo in ('luz', 'agua')),
  competencia date not null,
  consumo numeric(12,3),
  valor numeric(12,2)
);

-- ---------------------------------------------------------------------
-- Cobrança, documentos, configuração, auditoria
-- ---------------------------------------------------------------------
create table modelo_mensagem (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  canal canal_cobranca not null,
  assunto text,
  corpo text not null,
  ativo boolean not null default true
);

create table cobranca_envio (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid references contrato(id),
  lancamentos uuid[] not null,
  canal canal_cobranca not null,
  destinatario text not null,
  assunto text,
  texto text not null,
  status text not null default 'gerado' check (status in ('gerado', 'aberto_manual', 'enviado', 'falhou')),
  erro text,
  enviado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now()
);

create table modelo_documento (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  tipo text not null,           -- contrato, aditivo, notificacao_reajuste, recibo, entrega_chaves
  conteudo text not null,       -- texto com marcadores {{campo}}
  ativo boolean not null default true,
  atualizado_em timestamptz not null default now()
);

create table documento_gerado (
  id uuid primary key default gen_random_uuid(),
  modelo_id uuid references modelo_documento(id),
  contrato_id uuid references contrato(id) on delete set null,
  dados jsonb not null,
  arquivo text,
  criado_por uuid references auth.users(id) default auth.uid(),
  criado_em timestamptz not null default now()
);

create table anexo (
  id uuid primary key default gen_random_uuid(),
  entidade text not null,
  entidade_id uuid not null,
  caminho text not null,
  nome text,
  criado_em timestamptz not null default now()
);

create table configuracao (
  chave text primary key,
  valor jsonb not null,
  atualizado_em timestamptz not null default now()
);

create table auditoria (
  id bigserial primary key,
  tabela text not null,
  registro_id text,
  operacao text not null,
  antes jsonb,
  depois jsonb,
  usuario uuid default auth.uid(),
  em timestamptz not null default now()
);

create or replace function public.audita() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into auditoria (tabela, registro_id, operacao, antes, depois)
  values (tg_table_name,
          coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id')),
          tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['pessoa','contrato','contrato_valor','contrato_parte','lancamento',
                           'pagamento','pagamento_alocacao','despesa','reajuste','unidade',
                           'garantia','usuario_autorizado','modelo_documento','configuracao']
  loop
    execute format('create trigger trg_audita_%1$s after insert or update or delete on %1$I
                    for each row execute function public.audita()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Visões
-- ---------------------------------------------------------------------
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
       c.codigo as contrato_codigo
from lancamento l
left join (select lancamento_id, sum(valor) pago from pagamento_alocacao group by 1) a
  on a.lancamento_id = l.id
left join unidade u on u.id = l.unidade_id
left join contrato c on c.id = l.contrato_id;

-- Valor vigente de cada conta de um contrato numa data.
create or replace function public.valor_vigente(p_contrato uuid, p_conta text, p_data date)
returns numeric language sql stable as $$
  select valor from contrato_valor
  where contrato_id = p_contrato and conta = p_conta
    and vigencia_inicio <= p_data and (vigencia_fim is null or vigencia_fim >= p_data)
  order by vigencia_inicio desc limit 1
$$;

-- Gera os lançamentos do mês (competência) para contratos ativos e
-- salas de uso do proprietário (condomínio e IPTU como rateio).
create or replace function public.gerar_lancamentos(p_competencia date)
returns integer language plpgsql security invoker as $$
declare
  v_comp date := date_trunc('month', p_competencia)::date;
  v_count integer := 0;
  n integer;
begin
  if not public.pode_lancar() then
    raise exception 'Sem permissão para gerar lançamentos';
  end if;

  -- contratos ativos: uma linha por conta com valor vigente.
  -- quando o contrato tem várias unidades, o lançamento fica na unidade principal (a primeira).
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
  on conflict do nothing;
  get diagnostics n = row_count; v_count := v_count + n;

  -- salas de uso do proprietário: condomínio e IPTU como rateio, nunca dívida.
  insert into lancamento (unidade_id, competencia, conta, valor, vencimento, beneficiario_id, status, origem, descricao)
  select u.id, v_comp, x.conta, x.valor, (v_comp + interval '1 month' + interval '9 days')::date,
         u.usuario_proprietario_id, 'rateio', 'automatico', 'Uso do proprietário'
  from unidade u
  cross join lateral (values ('CONDOMINIO', u.condominio_padrao), ('IPTU', u.iptu_mensal_padrao)) x(conta, valor)
  where u.situacao = 'uso_proprietario' and coalesce(x.valor, 0) <> 0
    and not exists (select 1 from lancamento l where l.unidade_id = u.id and l.competencia = v_comp
                    and l.conta = x.conta and l.origem = 'automatico')
  ;
  get diagnostics n = row_count; v_count := v_count + n;
  return v_count;
end $$;

-- ---------------------------------------------------------------------
-- Segurança (RLS)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- leitura para qualquer papel; escrita para admin/operador; tabelas sensíveis só admin.
do $$
declare t text;
begin
  foreach t in array array['municipio','pessoa','conta_bancaria','proprietario','imovel','imovel_proprietario',
    'matricula_iptu','iptu_anual','unidade','indice','indice_valor','tipo_conta','contrato','contrato_unidade',
    'contrato_parte','contrato_valor','contrato_evento','garantia','reajuste','lancamento','pagamento',
    'pagamento_alocacao','encargo_atraso','reserva_temporada','classe_despesa','despesa','despesa_rateio',
    'leitura_consumo','modelo_mensagem','cobranca_envio','modelo_documento','documento_gerado','anexo']
  loop
    execute format('create policy ler on %I for select to authenticated using (public.pode_ler())', t);
    execute format('create policy gravar on %I for insert to authenticated with check (public.pode_lancar())', t);
    execute format('create policy alterar on %I for update to authenticated using (public.pode_lancar()) with check (public.pode_lancar())', t);
    execute format('create policy excluir on %I for delete to authenticated using (public.e_admin())', t);
  end loop;
end $$;

-- cadastros estruturais: só o admin altera
do $$
declare t text;
begin
  foreach t in array array['proprietario','imovel','imovel_proprietario','matricula_iptu','iptu_anual',
                           'indice','tipo_conta','classe_despesa','modelo_mensagem']
  loop
    execute format('drop policy gravar on %I', t);
    execute format('drop policy alterar on %I', t);
    execute format('create policy gravar on %I for insert to authenticated with check (public.e_admin())', t);
    execute format('create policy alterar on %I for update to authenticated using (public.e_admin()) with check (public.e_admin())', t);
  end loop;
end $$;

create policy ler on perfil for select to authenticated using (id = auth.uid() or public.e_admin());
create policy alterar on perfil for update to authenticated using (public.e_admin());
create policy admin on usuario_autorizado for all to authenticated using (public.e_admin()) with check (public.e_admin());
create policy ler on configuracao for select to authenticated using (public.pode_ler());
create policy admin on configuracao for all to authenticated using (public.e_admin()) with check (public.e_admin());
create policy ler on auditoria for select to authenticated using (public.e_admin());

grant execute on function public.gerar_lancamentos(date) to authenticated;
grant execute on function public.valor_vigente(uuid, text, date) to authenticated;
