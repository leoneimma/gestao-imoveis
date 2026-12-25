-- Ajustes apontados pelo linter de segurança do Supabase.
alter function public.pode_ler() set search_path = public;
alter function public.pode_lancar() set search_path = public;
alter function public.e_admin() set search_path = public;
alter function public.valor_vigente(uuid, text, date) set search_path = public;
alter function public.gerar_lancamentos(date) set search_path = public;

-- Funções de gatilho não devem ser chamadas via API.
revoke execute on function public.audita() from public, anon, authenticated;
revoke execute on function public.novo_usuario() from public, anon, authenticated;
revoke execute on function public.sincroniza_papel() from public, anon, authenticated;
-- papel_atual é usada pelas políticas de quem está logado; anônimos não precisam.
revoke execute on function public.papel_atual() from public, anon;
grant execute on function public.papel_atual() to authenticated;
revoke execute on function public.gerar_lancamentos(date) from public, anon;
