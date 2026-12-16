-- Notificações Web Push do painel ADM Vantta.
-- Executar uma vez no Supabase Dashboard > SQL Editor do projeto HeroPass.
-- Assinaturas e eventos são acessíveis somente pelo service_role (Edge Function).
create table if not exists public.vantta_adm_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_email text not null check (
    lower(owner_email) in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com')
  ),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  expiration_time timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vantta_adm_push_subscriptions_owner_idx
  on public.vantta_adm_push_subscriptions (lower(owner_email));
create index if not exists vantta_adm_push_subscriptions_expiration_idx
  on public.vantta_adm_push_subscriptions (expiration_time)
  where expiration_time is not null;

alter table public.vantta_adm_push_subscriptions enable row level security;
revoke all on public.vantta_adm_push_subscriptions from anon, authenticated;
grant all on public.vantta_adm_push_subscriptions to service_role;

create table if not exists public.vantta_adm_push_events (
  event_key text primary key,
  event_type text not null check (event_type in ('signup', 'payment')),
  status text not null default 'processing' check (status in ('processing', 'sent', 'failed')),
  attempts integer not null default 1,
  locked_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

create index if not exists vantta_adm_push_events_created_idx
  on public.vantta_adm_push_events (created_at desc);

alter table public.vantta_adm_push_events enable row level security;
revoke all on public.vantta_adm_push_events from anon, authenticated;
grant all on public.vantta_adm_push_events to service_role;

-- Claim atômico: eventos enviados nunca são repetidos; falhas e locks abandonados
-- podem ser retomados por reenvios do webhook sem duplicar envios concorrentes.
create or replace function public.claim_vantta_adm_push_event(
  p_event_key text,
  p_event_type text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  claimed boolean := false;
begin
  insert into public.vantta_adm_push_events (event_key, event_type, status, attempts, locked_at)
  values (p_event_key, p_event_type, 'processing', 1, now())
  on conflict (event_key) do update
    set status = 'processing',
        attempts = public.vantta_adm_push_events.attempts + 1,
        locked_at = now(),
        last_error = null
    where public.vantta_adm_push_events.status = 'failed'
       or (
         public.vantta_adm_push_events.status = 'processing'
         and public.vantta_adm_push_events.locked_at < now() - interval '5 minutes'
       )
  returning true into claimed;

  return coalesce(claimed, false);
end;
$$;

revoke all on function public.claim_vantta_adm_push_event(text, text) from public, anon, authenticated;
grant execute on function public.claim_vantta_adm_push_event(text, text) to service_role;
