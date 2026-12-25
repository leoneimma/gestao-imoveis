-- Data de óbito das pessoas e titulares do patrimônio sempre ligados ao cadastro de pessoas.
--
-- * O imóvel pode continuar em nome de quem faleceu até o inventário. A data de óbito fica na
--   pessoa, e a ficha do imóvel avisa enquanto essa pessoa constar como titular.
-- * Todo titular passa a ter uma pessoa. As partes antigas dos atos (vendedores, credores e
--   outros terceiros) continuam só no patrimônio, que tem acesso restrito.

alter table pessoa add column if not exists data_obito date;
alter table pessoa drop constraint if exists pessoa_obito_so_pf;
alter table pessoa add constraint pessoa_obito_so_pf check (data_obito is null or tipo = 'PF');
comment on column pessoa.data_obito is 'Data do óbito, só para pessoa física. Vazia se a pessoa está viva ou se não há informação.';

-- Liga o titular à pessoa com o mesmo CPF ou CNPJ; sem isso, à de mesmo nome completo, desde que
-- os documentos não sejam diferentes; se não houver, cadastra a pessoa.
create or replace function public.ligar_titular_pessoa()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.pessoa_id is not null then return new; end if;
  if new.documento is not null then
    select p.id into new.pessoa_id from pessoa p where p.documento = new.documento;
  end if;
  if new.pessoa_id is null then
    select p.id into new.pessoa_id from pessoa p
    where lower(btrim(p.nome)) = lower(btrim(new.nome))
      and (new.documento is null or nullif(p.documento, '') is null)
      and not exists (select 1 from pat_titular t where t.pessoa_id = p.id)
    order by p.criado_em limit 1;
  end if;
  if new.pessoa_id is null then
    insert into pessoa (tipo, nome, documento)
    values (case when length(new.documento) = 14 then 'PJ' else 'PF' end::tipo_pessoa, btrim(new.nome), new.documento)
    returning id into new.pessoa_id;
  end if;
  return new;
end $$;
revoke execute on function public.ligar_titular_pessoa() from public, anon, authenticated;

drop trigger if exists trg_titular_pessoa on pat_titular;
create trigger trg_titular_pessoa before insert on pat_titular
  for each row execute function public.ligar_titular_pessoa();

-- Titulares que já existem sem pessoa: usa a mesma regra, uma única vez.
create trigger trg_titular_pessoa_carga before update on pat_titular
  for each row execute function public.ligar_titular_pessoa();
update pat_titular set nome = nome where pessoa_id is null;
drop trigger trg_titular_pessoa_carga on pat_titular;
