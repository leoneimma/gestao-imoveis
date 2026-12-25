-- Documentos com categoria (identidade, contrato assinado, vistoria...) ligados a pessoas e contratos.
-- Arquivos (PDF e fotos) ficam no bucket privado "documentos"; só usuários autorizados acessam.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 20971520,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy documentos_ler on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.pode_ler());
create policy documentos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.pode_lancar());
create policy documentos_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and public.pode_lancar());

alter table anexo
  add column if not exists categoria text not null default 'outro',
  add column if not exists descricao text,
  add column if not exists tipo_mime text,
  add column if not exists tamanho integer,
  add column if not exists criado_por uuid references auth.users(id) default auth.uid();
alter table anexo drop constraint if exists anexo_entidade_check;
alter table anexo add constraint anexo_entidade_check check (entidade in ('pessoa', 'contrato', 'imovel', 'unidade'));
create index if not exists anexo_entidade_idx on anexo (entidade, entidade_id);

-- Operadores também podem remover um documento enviado por engano.
drop policy if exists excluir on anexo;
create policy excluir on anexo for delete to authenticated using (public.pode_lancar());
