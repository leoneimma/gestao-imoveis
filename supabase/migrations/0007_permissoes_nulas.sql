-- Sem papel definido, as funções de permissão devem responder "false" (e não nulo).
create or replace function public.pode_ler() returns boolean
language sql stable set search_path = public as $$ select coalesce(public.papel_atual() is not null, false) $$;
create or replace function public.pode_lancar() returns boolean
language sql stable set search_path = public as $$ select coalesce(public.papel_atual() in ('admin', 'operador'), false) $$;
create or replace function public.e_admin() returns boolean
language sql stable set search_path = public as $$ select coalesce(public.papel_atual() = 'admin', false) $$;
