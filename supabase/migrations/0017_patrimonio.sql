-- Cadastro patrimonial: imóveis da família (alugados ou não), registros (matrículas e transcrições),
-- atos, titulares e os PDFs. Fica em tabelas próprias (prefixo pat_), separadas da gestão de aluguéis:
-- contratos, lançamentos, rateios e telas atuais não mudam. pat_imovel.imovel_id liga ao imóvel dos aluguéis.
-- Só vê quem tem "ver patrimônio"; só altera quem, além disso, é administrador.

alter table usuario_autorizado add column if not exists ver_patrimonio boolean not null default false;
update usuario_autorizado set ver_patrimonio = true where papel = 'admin';

create or replace function public.pode_ver_patrimonio() returns boolean
language sql stable security definer set search_path = public as $$
  select public.papel_atual() is not null and exists (
    select 1 from usuario_autorizado u
    where u.ver_patrimonio and u.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
create or replace function public.pode_editar_patrimonio() returns boolean
language sql stable set search_path = public as $$ select public.e_admin() and public.pode_ver_patrimonio() $$;
revoke execute on function public.pode_ver_patrimonio() from public, anon;
revoke execute on function public.pode_editar_patrimonio() from public, anon;
grant execute on function public.pode_ver_patrimonio() to authenticated;
grant execute on function public.pode_editar_patrimonio() to authenticated;

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------
create table pat_imovel (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  imovel_id uuid unique references imovel(id) on delete set null,   -- imóvel correspondente nos aluguéis
  classificacao text not null default 'casa'
    check (classificacao in ('apartamento','casa','terreno','terra_nua','sala','predio','construcao','outro')),
  situacao text not null default 'proprio'
    check (situacao in ('proprio','vendido','em_inventario','em_regularizacao')),
  zona text not null default 'urbana' check (zona in ('urbana','rural')),
  logradouro text, numero text, complemento text, bairro text, cep text, municipio_nome text, uf char(2),
  area_terreno_m2 numeric(14,2) check (area_terreno_m2 >= 0),
  area_averbada_m2 numeric(14,2) check (area_averbada_m2 >= 0),      -- construção que consta do registro
  area_construida_m2 numeric(14,2) check (area_construida_m2 >= 0),  -- construção existente de fato
  inscricao_iptu text,
  cib text,                                    -- Cadastro Imobiliário Brasileiro (antigo NIRF, nos rurais)
  irpf_grupo text, irpf_codigo text,           -- ficha Bens e Direitos
  incra_codigo text, ccir text, car text, modulo_fiscal_ha numeric(10,4), georreferenciado boolean,
  observacao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index pat_imovel_nome_unico on pat_imovel (lower(btrim(nome)));

create table pat_titular (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  documento text check (documento ~ '^(\d{11}|\d{14})$'),
  pessoa_id uuid unique references pessoa(id) on delete set null,
  observacao text,
  criado_em timestamptz not null default now()
);
create unique index pat_titular_nome_unico on pat_titular (lower(btrim(nome)));

create table pat_registro (
  id uuid primary key default gen_random_uuid(),
  pat_imovel_id uuid references pat_imovel(id) on delete restrict,   -- vazio nos registros de terceiros
  relacao text not null default 'proprio' check (relacao in ('proprio','terceiro')),
  tipo text not null default 'matricula' check (tipo in ('matricula','transcricao')),
  numero text not null check (numero ~ '^\d+$'),                     -- só dígitos
  cnm text,
  cartorio text not null,
  livro text, folha text,
  aberto_em date,
  denominacao text,
  lote text, quadra text, setor text,
  area_m2 numeric(14,2),
  descricao text,
  registro_anterior text,
  situacao text not null default 'ativo' check (situacao in ('ativo','encerrado')),
  observacao text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (relacao = 'terceiro' or pat_imovel_id is not null),
  unique (cartorio, tipo, numero)
);
create index pat_registro_imovel_idx on pat_registro (pat_imovel_id);

create table pat_arquivo (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null references pat_registro(id) on delete restrict,
  nome text not null,
  caminho text unique,                         -- vazio enquanto o PDF não foi enviado
  tamanho bigint, paginas integer,
  enviado_em timestamptz, enviado_por uuid references auth.users(id),
  criado_em timestamptz not null default now()
);
create index pat_arquivo_registro_idx on pat_arquivo (registro_id);

-- Texto (OCR) de cada página do PDF, para a pesquisa.
create table pat_pagina (
  arquivo_id uuid not null references pat_arquivo(id) on delete cascade,
  pagina integer not null check (pagina > 0),
  texto text not null default '',
  busca tsvector generated always as (to_tsvector('portuguese', texto)) stored,
  primary key (arquivo_id, pagina)
);
create index pat_pagina_busca_idx on pat_pagina using gin (busca);

create table pat_certidao (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null references pat_registro(id) on delete cascade,
  arquivo_id uuid references pat_arquivo(id) on delete set null,
  emitida_em date,
  folhas_recebidas integer, folhas_total integer,
  autenticidade text,
  observacao text,
  criado_em timestamptz not null default now(),
  check (folhas_recebidas is null or folhas_total is null or folhas_recebidas <= folhas_total)
);
create index pat_certidao_registro_idx on pat_certidao (registro_id);
create index pat_certidao_arquivo_idx on pat_certidao (arquivo_id);

create table pat_ato (
  id uuid primary key default gen_random_uuid(),
  registro_id uuid not null references pat_registro(id) on delete cascade,
  tipo text not null check (tipo in ('R','AV','T')),                 -- registro, averbação, transcrição
  numero integer not null check (numero >= 0),
  data date,
  protocolo text,
  natureza text not null,
  resumo text,
  valor numeric(18,2), moeda text not null default 'R$',             -- valor na moeda da época
  valor_fiscal numeric(18,2),
  titulo text,                                                       -- escritura, formal de partilha, tabelionato, livro e folhas
  pagina integer,                                                    -- página do PDF
  onus boolean not null default false,
  cancelado_por_id uuid references pat_ato(id) on delete set null,
  duvida text,                                                       -- ponto que o OCR não deixou claro
  conferido_em timestamptz, conferido_por uuid references auth.users(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (registro_id, tipo, numero)
);
create index pat_ato_cancelado_idx on pat_ato (cancelado_por_id);

create table pat_ato_parte (
  id uuid primary key default gen_random_uuid(),
  ato_id uuid not null references pat_ato(id) on delete cascade,
  papel text not null check (papel in ('transmitente','adquirente','credor','devedor','usufrutuario','interessado')),
  nome text not null,
  documento text,
  fracao text,
  ordem integer not null default 0,
  titular_id uuid references pat_titular(id) on delete set null
);
create index pat_ato_parte_ato_idx on pat_ato_parte (ato_id);
create index pat_ato_parte_titular_idx on pat_ato_parte (titular_id);

create table pat_titularidade (
  id uuid primary key default gen_random_uuid(),
  pat_imovel_id uuid not null references pat_imovel(id) on delete cascade,
  titular_id uuid not null references pat_titular(id) on delete restrict,
  direito text not null default 'plena' check (direito in ('plena','nua','usufruto')),
  fracao_num integer not null check (fracao_num > 0),
  fracao_den integer not null check (fracao_den > 0),
  inicio date, fim date,
  ato_id uuid references pat_ato(id) on delete set null,
  presumida boolean not null default false,                          -- o registro não traz a divisão
  observacao text,
  criado_em timestamptz not null default now(),
  check (fracao_num <= fracao_den),
  check (fim is null or inicio is null or fim >= inicio)
);
create index pat_titularidade_imovel_idx on pat_titularidade (pat_imovel_id);
create index pat_titularidade_titular_idx on pat_titularidade (titular_id);
create index pat_titularidade_ato_idx on pat_titularidade (ato_id);

-- O ato que cancela precisa ser do mesmo registro.
create or replace function public.pat_confere_cancelamento() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.cancelado_por_id is not null and (new.cancelado_por_id = new.id or not exists (
      select 1 from pat_ato a where a.id = new.cancelado_por_id and a.registro_id = new.registro_id)) then
    raise exception 'O ato que cancela precisa ser outro ato do mesmo registro.';
  end if;
  return new;
end $$;
revoke execute on function public.pat_confere_cancelamento() from public, anon, authenticated;
create trigger trg_pat_confere_cancelamento before insert or update on pat_ato
for each row execute function public.pat_confere_cancelamento();

create view vw_pat_onus_vigente with (security_invoker = true) as
select a.id, a.registro_id, r.pat_imovel_id, a.tipo, a.numero, a.data, a.natureza, a.resumo, a.valor, a.moeda, a.conferido_em
from pat_ato a join pat_registro r on r.id = a.registro_id
where a.onus and a.cancelado_por_id is null;
revoke all on vw_pat_onus_vigente from anon;

-- ---------------------------------------------------------------------
-- Permissões e auditoria
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['pat_imovel','pat_titular','pat_registro','pat_arquivo','pat_pagina','pat_certidao',
                           'pat_ato','pat_ato_parte','pat_titularidade']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon', t);
    execute format('create policy ler on %I for select to authenticated using ((select public.pode_ver_patrimonio()))', t);
    execute format('create policy gravar on %I for insert to authenticated with check ((select public.pode_editar_patrimonio()))', t);
    execute format('create policy alterar on %I for update to authenticated using ((select public.pode_editar_patrimonio())) with check ((select public.pode_editar_patrimonio()))', t);
    execute format('create policy excluir on %I for delete to authenticated using ((select public.pode_editar_patrimonio()))', t);
    if t <> 'pat_pagina' then
      execute format('create trigger trg_audita_%1$s after insert or update or delete on %1$I for each row execute function public.audita()', t);
    end if;
  end loop;
end $$;

-- O histórico de alterações do patrimônio segue a mesma restrição.
drop policy if exists ler on auditoria;
create policy ler on auditoria for select to authenticated
  using (public.e_admin() and (tabela not like 'pat\_%' or public.pode_ver_patrimonio()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('patrimonio', 'patrimonio', false, 52428800, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy patrimonio_ler on storage.objects for select to authenticated
  using (bucket_id = 'patrimonio' and public.pode_ver_patrimonio());
create policy patrimonio_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'patrimonio' and public.pode_editar_patrimonio());
create policy patrimonio_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'patrimonio' and public.pode_editar_patrimonio());
