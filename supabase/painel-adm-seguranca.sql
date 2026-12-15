-- Painel ADM Vantta: endurecimento de segurança (auditoria 2026-12-15).
-- Rodar no Supabase Dashboard > SQL Editor (projeto HeroPass wiulegwshqyqssnkmlbf).
-- Idempotente. Recria as policies das 3 tabelas do painel do zero:
--  * heropass_cadastros: anon só INSERE lead novo (status='novo'); leitura/escrita só ADM.
--  * vantta_contatos: só ADM (anon sem acesso).
--  * vantta_gateways: anon lê só colunas públicas de gateway ativa+online
--    (checkout); observacao/last_error nunca vazam; gestão só ADM.
-- Nenhum segredo nestas tabelas.

-- ===== heropass_cadastros =====
alter table public.heropass_cadastros enable row level security;
revoke all on public.heropass_cadastros from anon;
grant insert on public.heropass_cadastros to anon;
grant select, insert, update on public.heropass_cadastros to authenticated;

do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'heropass_cadastros'
  loop
    execute format('drop policy %I on public.heropass_cadastros', p.policyname);
  end loop;
end $$;

-- Formulário público: só lead novo, nunca nasce "pagou"/"ativado".
create policy "Allow anon insert"
  on public.heropass_cadastros
  for insert
  to anon
  with check (coalesce(status, 'novo') = 'novo');

create policy "Admins leem cadastros"
  on public.heropass_cadastros
  for select
  to authenticated
  using (lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'));

create policy "Admins inserem cadastros"
  on public.heropass_cadastros
  for insert
  to authenticated
  with check (lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'));

create policy "Admins atualizam cadastros"
  on public.heropass_cadastros
  for update
  to authenticated
  using (lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'))
  with check (lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'));

-- ===== vantta_contatos (se já existir) =====
do $$
begin
  if to_regclass('public.vantta_contatos') is not null then
    execute 'alter table public.vantta_contatos enable row level security';
    execute 'revoke all on public.vantta_contatos from anon';
    execute 'grant select, insert, update, delete on public.vantta_contatos to authenticated';
  end if;
end $$;

do $$
declare p record;
begin
  if to_regclass('public.vantta_contatos') is not null then
    for p in select policyname from pg_policies
             where schemaname = 'public' and tablename = 'vantta_contatos'
    loop
      execute format('drop policy %I on public.vantta_contatos', p.policyname);
    end loop;
    execute $pol$
      create policy "Admins gerenciam contatos"
        on public.vantta_contatos
        for all
        to authenticated
        using (lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'))
        with check (lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'))
    $pol$;
  end if;
end $$;

-- ===== vantta_gateways =====
alter table public.vantta_gateways enable row level security;
revoke all on public.vantta_gateways from anon;
-- Checkout público só precisa destas colunas (links são públicos por natureza).
grant select (id, nome, provedor, prioridade, ativo, status, taxa, links, prefill, prefill_template)
  on public.vantta_gateways to anon;
grant select, insert, update, delete on public.vantta_gateways to authenticated;

do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'vantta_gateways'
  loop
    execute format('drop policy %I on public.vantta_gateways', p.policyname);
  end loop;
end $$;

create policy "Checkout le gateway ativa"
  on public.vantta_gateways
  for select
  to anon
  using (ativo = true and status = 'online');

create policy "Admins gerenciam gateways"
  on public.vantta_gateways
  for all
  to authenticated
  using (lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'))
  with check (lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'));
