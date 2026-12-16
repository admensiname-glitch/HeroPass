-- Painel ADM Vantta: correção Contatos + watcher do Jarvis.
-- Rodar no Supabase Dashboard > SQL Editor (projeto HeroPass
-- wiulegwshqyqssnkmlbf). Idempotente.
--
-- Diagnóstico (2026-12-15): a tabela EXISTE com 381 contatos importados
-- (comprou 4 / nao_comprou 12 / sem_classificacao 365), mas com colunas
-- id/nome/telefone/etiqueta/ddd. O painel pedia status/origem/observacao
-- e recebia 42703 "column status does not exist", mostrando
-- "tabela não criada". O painel já lê os dois schemas; este SQL alinha
-- o banco (origem/observacao, check, RLS) e cria a RPC do watcher.

create table if not exists public.vantta_contatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null default '',
  telefone text not null unique,
  etiqueta text not null default 'sem_classificacao',
  ddd text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.vantta_contatos
  add column if not exists etiqueta text not null default 'sem_classificacao',
  add column if not exists ddd text,
  add column if not exists origem text not null default 'whatsapp',
  add column if not exists observacao text;

update public.vantta_contatos
   set etiqueta = 'sem_classificacao'
 where etiqueta is null
    or etiqueta not in ('comprou', 'nao_comprou', 'sem_classificacao');

alter table public.vantta_contatos
  drop constraint if exists vantta_contatos_etiqueta_check;
alter table public.vantta_contatos
  add constraint vantta_contatos_etiqueta_check
  check (etiqueta in ('comprou', 'nao_comprou', 'sem_classificacao'));

-- DDD a partir do telefone normalizado (55 + DDD + número).
update public.vantta_contatos
   set ddd = substring(regexp_replace(telefone, '\D', '', 'g') from 3 for 2)
 where (ddd is null or ddd = '')
   and length(regexp_replace(telefone, '\D', '', 'g')) >= 12;

create unique index if not exists vantta_contatos_telefone_key
  on public.vantta_contatos (telefone);
create index if not exists vantta_contatos_etiqueta_idx
  on public.vantta_contatos (etiqueta);

alter table public.vantta_contatos enable row level security;
revoke all on public.vantta_contatos from anon;
grant select, insert, update, delete on public.vantta_contatos to authenticated;

drop policy if exists "Admins gerenciam contatos" on public.vantta_contatos;
create policy "Admins gerenciam contatos"
  on public.vantta_contatos
  for all
  to authenticated
  using (
    lower(auth.jwt() ->> 'email') in (
      'gabrieldejesuskk@gmail.com',
      'alemoreira2236@gmail.com'
    )
  )
  with check (
    lower(auth.jwt() ->> 'email') in (
      'gabrieldejesuskk@gmail.com',
      'alemoreira2236@gmail.com'
    )
  );

-- Watcher de execução imediata do Jarvis ADM: expõe SÓ a contagem de
-- pedidos pendentes (nenhum dado do pedido), para o hook acordar o
-- agente em segundos sem precisar de credencial no script de polling.
create or replace function public.jarvis_pendentes_count()
returns integer
language sql
security definer
set search_path = public
as $$
  select count(*)::integer
    from public.vantta_jarvis_mensagens
   where status = 'pendente'
$$;

revoke all on function public.jarvis_pendentes_count() from public;
grant execute on function public.jarvis_pendentes_count() to anon, authenticated;
