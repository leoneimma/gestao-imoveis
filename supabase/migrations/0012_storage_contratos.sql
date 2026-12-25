-- Arquivos dos contratos (PDF assinado) no Storage, privados: só usuários autorizados acessam.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contratos', 'contratos', false, 20971520, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy contratos_ler on storage.objects for select to authenticated
  using (bucket_id = 'contratos' and public.pode_ler());
create policy contratos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'contratos' and public.pode_lancar());
create policy contratos_alterar on storage.objects for update to authenticated
  using (bucket_id = 'contratos' and public.pode_lancar()) with check (bucket_id = 'contratos' and public.pode_lancar());
create policy contratos_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'contratos' and public.pode_lancar());

alter table contrato add column if not exists arquivo_assinado_em timestamptz;
