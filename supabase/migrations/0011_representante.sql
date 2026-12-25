-- Representantes (pessoas físicas) de pessoas jurídicas, usados na qualificação dos contratos.
create table if not exists pessoa_representante (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references pessoa(id) on delete cascade,
  representante_id uuid not null references pessoa(id) on delete cascade,
  cargo text,                                   -- sócio-administrador, diretor, procurador...
  principal boolean not null default false,     -- quem assina por padrão
  observacao text,
  criado_em timestamptz not null default now(),
  unique (empresa_id, representante_id),
  check (empresa_id <> representante_id)
);
create index if not exists pessoa_representante_rep_idx on pessoa_representante (representante_id);

alter table pessoa_representante enable row level security;
create policy ler on pessoa_representante for select to authenticated using (public.pode_ler());
create policy gravar on pessoa_representante for insert to authenticated with check (public.pode_lancar());
create policy alterar on pessoa_representante for update to authenticated using (public.pode_lancar()) with check (public.pode_lancar());
create policy excluir on pessoa_representante for delete to authenticated using (public.pode_lancar());
