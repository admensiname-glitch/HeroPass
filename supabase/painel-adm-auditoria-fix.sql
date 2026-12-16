-- Auditoria ADM 2026-12-15: RLS gateways.
-- Anon lia TODAS as gateways (offline + observacao/last_error).
-- Checkout público só precisa da gateway ativa/online e colunas públicas.
alter table public.vantta_gateways enable row level security;
revoke all on public.vantta_gateways from anon;
grant select (id,nome,provedor,prioridade,ativo,status,taxa,links,prefill,prefill_template)
  on public.vantta_gateways to anon;
grant select,insert,update,delete on public.vantta_gateways to authenticated;
drop policy if exists "Publico le gateways ativas" on public.vantta_gateways;
drop policy if exists "Anon le gateways ativas" on public.vantta_gateways;
drop policy if exists "Gateways publicas" on public.vantta_gateways;
create policy "Publico le gateways ativas"
  on public.vantta_gateways for select to anon
  using (ativo = true and status = 'online');
-- Admins: garantir policy (nome pode variar; esta é idempotente pelo nome)
drop policy if exists "Admins gerenciam gateways" on public.vantta_gateways;
create policy "Admins gerenciam gateways"
  on public.vantta_gateways for all to authenticated
  using (lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com','alemoreira2236@gmail.com'))
  with check (lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com','alemoreira2236@gmail.com'));
