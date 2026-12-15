-- Painel ADM Vantta: adiciona alemoreira2236@gmail.com à allowlist
-- (pedido de Gabriel em 2026-12-15; e-mail temporário, acesso por código OTP).
-- Rodar no Supabase Dashboard > SQL Editor (projeto HeroPass wiulegwshqyqssnkmlbf).
-- Aditivo e idempotente: mantém gabrieldejesuskk@gmail.com e as policies
-- existentes (inclusive "Allow anon insert" do formulário). Sem login,
-- a leitura continua bloqueada.

grant select, update on public.heropass_cadastros to authenticated;

drop policy if exists "Admin2 pode ler cadastros" on public.heropass_cadastros;
create policy "Admin2 pode ler cadastros"
  on public.heropass_cadastros
  for select
  to authenticated
  using (lower(auth.jwt() ->> 'email') = 'alemoreira2236@gmail.com');

drop policy if exists "Admin2 pode atualizar cadastros" on public.heropass_cadastros;
create policy "Admin2 pode atualizar cadastros"
  on public.heropass_cadastros
  for update
  to authenticated
  using (lower(auth.jwt() ->> 'email') = 'alemoreira2236@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'alemoreira2236@gmail.com');

-- Gateways: mesmo acesso de gestão do ADM principal.
grant select, insert, update, delete on public.vantta_gateways to authenticated;

drop policy if exists "Admin2 gerencia gateways" on public.vantta_gateways;
create policy "Admin2 gerencia gateways"
  on public.vantta_gateways
  for all
  to authenticated
  using (lower(auth.jwt() ->> 'email') = 'alemoreira2236@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'alemoreira2236@gmail.com');
