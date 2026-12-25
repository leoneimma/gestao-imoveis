-- Só e-mails da lista usuario_autorizado podem criar conta (Google ou código).
-- Qualquer outro cadastro é recusado pelo banco antes de existir.
create or replace function public.bloqueia_nao_autorizado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from usuario_autorizado u where u.email = lower(coalesce(new.email, ''))) then
    raise exception 'acesso_nao_autorizado' using errcode = '42501';
  end if;
  return new;
end $$;

revoke execute on function public.bloqueia_nao_autorizado() from public, anon, authenticated;

drop trigger if exists trg_bloqueia_nao_autorizado on auth.users;
create trigger trg_bloqueia_nao_autorizado before insert on auth.users
for each row execute function public.bloqueia_nao_autorizado();
