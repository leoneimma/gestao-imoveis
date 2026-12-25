-- Travas para que nada aponte para sala de outra edificação.
-- Os dados atuais já obedecem a todas (conferido antes de aplicar).

create or replace function public.confere_edificacao_sala()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  if tg_table_name = 'despesa' then
    if new.unidade_id is not null and exists (select 1 from unidade u where u.id = new.unidade_id and u.imovel_id <> new.imovel_id) then
      raise exception 'A sala da despesa é de outra edificação.';
    end if;
    if tg_op = 'UPDATE' and new.imovel_id is distinct from old.imovel_id and exists (
      select 1 from despesa_rateio r join unidade u on u.id = r.unidade_id where r.despesa_id = new.id and u.imovel_id <> new.imovel_id) then
      raise exception 'A despesa tem rateio entre salas de outra edificação. Refaça o rateio antes de trocar a edificação.';
    end if;
  elsif tg_table_name = 'despesa_rateio' then
    if exists (select 1 from despesa d join unidade u on u.id = new.unidade_id where d.id = new.despesa_id and u.imovel_id <> d.imovel_id) then
      raise exception 'O rateio só pode incluir salas da edificação da despesa.';
    end if;
  elsif tg_table_name = 'lancamento' then
    if new.unidade_id is not null and new.contrato_id is not null and exists (
      select 1 from contrato c join unidade u on u.id = new.unidade_id where c.id = new.contrato_id and u.imovel_id <> c.imovel_id) then
      raise exception 'A sala do lançamento é de outra edificação que não a do contrato.';
    end if;
  elsif tg_table_name = 'unidade' then
    if new.usuario_proprietario_id is not null and not exists (
      select 1 from imovel_proprietario ip where ip.imovel_id = new.imovel_id and ip.proprietario_id = new.usuario_proprietario_id) then
      raise exception 'Quem usa a sala precisa ser um dos proprietários desta edificação.';
    end if;
    if tg_op = 'UPDATE' and new.imovel_id is distinct from old.imovel_id and (
      exists (select 1 from contrato_unidade cu where cu.unidade_id = new.id)
      or exists (select 1 from despesa d where d.unidade_id = new.id)
      or exists (select 1 from despesa_rateio r where r.unidade_id = new.id)) then
      raise exception 'A sala já tem contratos ou despesas; não pode mudar de edificação.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_confere_sala on public.despesa;
create trigger trg_confere_sala before insert or update of imovel_id, unidade_id on public.despesa
  for each row execute function public.confere_edificacao_sala();
drop trigger if exists trg_confere_sala on public.despesa_rateio;
create trigger trg_confere_sala before insert or update on public.despesa_rateio
  for each row execute function public.confere_edificacao_sala();
drop trigger if exists trg_confere_sala on public.lancamento;
create trigger trg_confere_sala before insert or update of unidade_id, contrato_id on public.lancamento
  for each row execute function public.confere_edificacao_sala();
drop trigger if exists trg_confere_sala on public.unidade;
create trigger trg_confere_sala before insert or update of imovel_id, usuario_proprietario_id on public.unidade
  for each row execute function public.confere_edificacao_sala();

-- Cobrança por beneficiário: nome que assina a mensagem (a chave PIX vem da conta padrão do beneficiário).
alter table public.proprietario add column if not exists remetente_nome text;
