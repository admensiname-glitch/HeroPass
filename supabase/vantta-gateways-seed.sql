-- Seed/correção das gateways Vantta (Supabase projeto HeroPass).
-- Schema real da tabela: `prefill` é boolean — true repassa
-- nome, e-mail, telefone e CPF do formulário para o checkout.
-- Na Cakto isso vira ?name=&email=&confirmEmail=&document=&phone=
-- (telefone só DDD + número, sem o 55). Template vazio = padrão Cakto.
-- Idempotente: pode rodar de novo sem duplicar a Cakto.

create table if not exists public.vantta_gateways (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  provedor text not null default 'outro',
  prioridade integer not null default 100,
  ativo boolean not null default true,
  status text not null default 'online'
    check (status in ('online', 'offline', 'manutencao')),
  taxa numeric(10,2) not null default 0.99,
  links jsonb not null default '{}'::jsonb,
  prefill boolean not null default true,
  prefill_template text not null default '',
  observacao text,
  last_checked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Cakto atual como prioridade 1, com prefill ligado.
insert into public.vantta_gateways
  (nome, provedor, prioridade, ativo, status, taxa, prefill, prefill_template, links)
select 'Cakto', 'cakto', 1, true, 'online', 0.99, true, '',
  jsonb_build_object(
    'Individual', 'https://pay.cakto.com.br/cw2gfga_1472076',
    'Duplo', 'https://pay.cakto.com.br/ia9ghri',
    'Triplo', 'https://pay.cakto.com.br/327o55g',
    'Quarteto', 'https://pay.cakto.com.br/3emuvc4',
    'TotalPass Família', 'https://pay.cakto.com.br/36w346h'
  )
where not exists (select 1 from public.vantta_gateways where provedor = 'cakto');

-- Se a Cakto já existia (ex.: seed antigo), garante o repasse dos dados
-- e os links atuais sem mexer em ativo/status/prioridade escolhidos no ADM.
update public.vantta_gateways
set prefill = true,
    prefill_template = '',
    taxa = 0.99,
    links = jsonb_build_object(
      'Individual', 'https://pay.cakto.com.br/cw2gfga_1472076',
      'Duplo', 'https://pay.cakto.com.br/ia9ghri',
      'Triplo', 'https://pay.cakto.com.br/327o55g',
      'Quarteto', 'https://pay.cakto.com.br/3emuvc4',
      'TotalPass Família', 'https://pay.cakto.com.br/36w346h'
    ),
    updated_at = now()
where provedor = 'cakto';
