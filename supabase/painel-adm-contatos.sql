-- Painel ADM Vantta: aba Contatos (pedido de Gabriel em 2026-12-15).
-- Rodar no Supabase Dashboard > SQL Editor (projeto HeroPass wiulegwshqyqssnkmlbf).
-- Idempotente. RLS: só os e-mails ADM leem/escrevem; anon não acessa nada.
-- Nenhum segredo nesta tabela: nome, telefone, status, origem, observação.

create table if not exists public.vantta_contatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null default '',
  telefone text not null,
  telefone_digitos text generated always as (regexp_replace(telefone, '\D', '', 'g')) stored,
  status text not null default 'sem_classificacao'
    check (status in ('comprou', 'nao_comprou', 'sem_classificacao')),
  origem text not null default 'manual'
    check (origem in ('whatsapp', 'site', 'instagram', 'indicacao', 'manual', 'outro')),
  observacao text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Um contato por número (dígitos normalizados com DDI pelo painel).
create unique index if not exists vantta_contatos_telefone_digitos_key
  on public.vantta_contatos (telefone_digitos);

create index if not exists vantta_contatos_status_idx
  on public.vantta_contatos (status);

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
