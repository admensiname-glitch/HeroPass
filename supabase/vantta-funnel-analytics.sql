-- Funil anônimo do site Vantta. Executar no Supabase SQL Editor.
-- Não armazena nome, e-mail, telefone, CPF/CNPJ, endereço, IP, user-agent,
-- fingerprint, texto digitado, dados de pagamento ou identificador de pedido.
create table if not exists public.vantta_funnel_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  event_name text not null check (event_name in (
    'page_view','plans_cta_clicked','benefits_cta_clicked','contact_cta_clicked',
    'plan_cta_clicked','checkout_started','plan_selected','payment_method_selected',
    'checkout_ready','pix_checkout_opened','pix_gateway_attempt','pix_gateway_fallback','pix_checkout_unavailable'
  )),
  route text not null check (route ~ '^/[A-Za-z0-9/_-]{0,100}$'),
  cta text null check (cta is null or cta in (
    'nav_plans','hero_plans','hero_benefits','wellhub_plans','plan_card',
    'totalpass_card','faq_contact','footer_plans','footer_contact',
    'floating_whatsapp','nav_contact'
  )),
  plan text null check (plan is null or plan in (
    'Individual','Duplo','Triplo','Quarteto','TotalPass Família'
  )),
  gateway text null check (gateway is null or (length(gateway) between 1 and 40)),
  payment_method text null,
  created_at timestamptz not null default now()
);

create index if not exists vantta_funnel_events_created_idx
  on public.vantta_funnel_events (created_at desc);
create index if not exists vantta_funnel_events_stage_idx
  on public.vantta_funnel_events (event_name, created_at desc);
create index if not exists vantta_funnel_events_session_idx
  on public.vantta_funnel_events (session_id, created_at desc);

alter table public.vantta_funnel_events enable row level security;
revoke all on public.vantta_funnel_events from anon, authenticated;
grant insert on public.vantta_funnel_events to anon;

drop policy if exists "Publico registra eventos anonimos validados" on public.vantta_funnel_events;
create policy "Publico registra eventos anonimos validados"
  on public.vantta_funnel_events
  for insert to anon
  with check (
    event_name in (
      'page_view','plans_cta_clicked','benefits_cta_clicked','contact_cta_clicked',
      'plan_cta_clicked','checkout_started','plan_selected','payment_method_selected',
      'checkout_ready','pix_checkout_opened','pix_gateway_attempt','pix_gateway_fallback','pix_checkout_unavailable'
    )
    and route ~ '^/[A-Za-z0-9/_-]{0,100}$'
  );

-- ADM recebe apenas agregados; não há SELECT público nem leitura individual dos eventos.
create or replace view public.vantta_funnel_aggregate
with (security_barrier = true) as
select
  date_trunc('day', e.created_at)::date as event_day,
  e.event_name,
  e.route,
  e.plan,
  e.gateway,
  count(*)::bigint as event_count,
  count(distinct e.session_id)::bigint as sessions,
  round(
    100.0 * count(distinct e.session_id)::numeric /
    nullif((
      select count(distinct pv.session_id)
      from public.vantta_funnel_events pv
      where pv.event_name = 'page_view'
        and pv.created_at::date = e.created_at::date
    ), 0),
    2
  ) as conversion_from_daily_visitors_pct
from public.vantta_funnel_events e
where lower(auth.jwt() ->> 'email') in (
  'gabrieldejesuskk@gmail.com',
  'alemoreira2236@gmail.com'
)
group by date_trunc('day', e.created_at)::date, e.event_name, e.route, e.plan, e.gateway;

create or replace view public.vantta_funnel_stage_conversion
with (security_barrier = true) as
with session_stage as (
  select distinct
    date_trunc('day', created_at)::date as event_day,
    session_id,
    case
      when event_name = 'page_view' then 1
      when event_name = 'plan_cta_clicked' then 2
      when event_name = 'checkout_started' then 3
      when event_name = 'plan_selected' then 4
      when event_name = 'payment_method_selected' then 5
      when event_name = 'checkout_ready' then 6
      when event_name = 'pix_checkout_opened' then 7
    end as stage_order
  from public.vantta_funnel_events
), stage_counts as (
  select event_day, stage_order, count(*)::bigint as sessions
  from session_stage
  where stage_order is not null
  group by event_day, stage_order
), stage_transitions as (
  select current_stage.event_day, current_stage.stage_order,
         count(*)::bigint as sessions_from_previous_stage
  from session_stage current_stage
  join session_stage previous_stage
    on previous_stage.event_day = current_stage.event_day
   and previous_stage.session_id = current_stage.session_id
   and previous_stage.stage_order = current_stage.stage_order - 1
  where current_stage.stage_order is not null
  group by current_stage.event_day, current_stage.stage_order
), named_stages as (
  select
    event_day,
    stage_order,
    case stage_order
      when 1 then 'Visitas'
      when 2 then 'Clique em contratar'
      when 3 then 'Início da contratação'
      when 4 then 'Plano selecionado'
      when 5 then 'Pagamento selecionado'
      when 6 then 'Checkout pronto'
      when 7 then 'Checkout Pix aberto'
    end as stage,
    sessions
  from stage_counts
)
select
  current_stage.event_day,
  current_stage.stage_order,
  current_stage.stage,
  current_stage.sessions,
  previous_count.sessions as previous_stage_sessions,
  coalesce(transitions.sessions_from_previous_stage, 0) as sessions_from_previous_stage,
  round(
    100.0 * coalesce(transitions.sessions_from_previous_stage, 0)::numeric /
    nullif(previous_count.sessions, 0),
    2
  ) as conversion_from_previous_stage_pct
from named_stages current_stage
left join stage_counts previous_count
  on previous_count.event_day = current_stage.event_day
 and previous_count.stage_order = current_stage.stage_order - 1
left join stage_transitions transitions
  on transitions.event_day = current_stage.event_day
 and transitions.stage_order = current_stage.stage_order
where lower(auth.jwt() ->> 'email') in (
  'gabrieldejesuskk@gmail.com',
  'alemoreira2236@gmail.com'
);

revoke all on public.vantta_funnel_aggregate from public, anon, authenticated;
revoke all on public.vantta_funnel_stage_conversion from public, anon, authenticated;
grant select on public.vantta_funnel_aggregate to authenticated;
grant select on public.vantta_funnel_stage_conversion to authenticated;
),
  payment_method text null check (payment_method is null or payment_method in ('pix','cartao','boleto')),
  created_at timestamptz not null default now()
);

create index if not exists vantta_funnel_events_created_idx
  on public.vantta_funnel_events (created_at desc);
create index if not exists vantta_funnel_events_stage_idx
  on public.vantta_funnel_events (event_name, created_at desc);
create index if not exists vantta_funnel_events_session_idx
  on public.vantta_funnel_events (session_id, created_at desc);

alter table public.vantta_funnel_events enable row level security;
revoke all on public.vantta_funnel_events from anon, authenticated;
grant insert on public.vantta_funnel_events to anon;

drop policy if exists "Publico registra eventos anonimos validados" on public.vantta_funnel_events;
create policy "Publico registra eventos anonimos validados"
  on public.vantta_funnel_events
  for insert to anon
  with check (
    event_name in (
      'page_view','plans_cta_clicked','benefits_cta_clicked','contact_cta_clicked',
      'plan_cta_clicked','checkout_started','plan_selected','payment_method_selected',
      'checkout_ready','pix_checkout_opened','pix_gateway_attempt','pix_gateway_fallback','pix_checkout_unavailable'
    )
    and route ~ '^/[A-Za-z0-9/_-]{0,100}$'
  );

-- ADM recebe apenas agregados; não há SELECT público nem leitura individual dos eventos.
create or replace view public.vantta_funnel_aggregate
with (security_barrier = true) as
select
  date_trunc('day', e.created_at)::date as event_day,
  e.event_name,
  e.route,
  e.plan,
  e.gateway,
  count(*)::bigint as event_count,
  count(distinct e.session_id)::bigint as sessions,
  round(
    100.0 * count(distinct e.session_id)::numeric /
    nullif((
      select count(distinct pv.session_id)
      from public.vantta_funnel_events pv
      where pv.event_name = 'page_view'
        and pv.created_at::date = e.created_at::date
    ), 0),
    2
  ) as conversion_from_daily_visitors_pct
from public.vantta_funnel_events e
where lower(auth.jwt() ->> 'email') in (
  'gabrieldejesuskk@gmail.com',
  'alemoreira2236@gmail.com'
)
group by date_trunc('day', e.created_at)::date, e.event_name, e.route, e.plan, e.gateway;

create or replace view public.vantta_funnel_stage_conversion
with (security_barrier = true) as
with session_stage as (
  select distinct
    date_trunc('day', created_at)::date as event_day,
    session_id,
    case
      when event_name = 'page_view' then 1
      when event_name = 'plan_cta_clicked' then 2
      when event_name = 'checkout_started' then 3
      when event_name = 'plan_selected' then 4
      when event_name = 'payment_method_selected' then 5
      when event_name = 'checkout_ready' then 6
      when event_name = 'pix_checkout_opened' then 7
    end as stage_order
  from public.vantta_funnel_events
), stage_counts as (
  select event_day, stage_order, count(*)::bigint as sessions
  from session_stage
  where stage_order is not null
  group by event_day, stage_order
), stage_transitions as (
  select current_stage.event_day, current_stage.stage_order,
         count(*)::bigint as sessions_from_previous_stage
  from session_stage current_stage
  join session_stage previous_stage
    on previous_stage.event_day = current_stage.event_day
   and previous_stage.session_id = current_stage.session_id
   and previous_stage.stage_order = current_stage.stage_order - 1
  where current_stage.stage_order is not null
  group by current_stage.event_day, current_stage.stage_order
), named_stages as (
  select
    event_day,
    stage_order,
    case stage_order
      when 1 then 'Visitas'
      when 2 then 'Clique em contratar'
      when 3 then 'Início da contratação'
      when 4 then 'Plano selecionado'
      when 5 then 'Pagamento selecionado'
      when 6 then 'Checkout pronto'
      when 7 then 'Checkout Pix aberto'
    end as stage,
    sessions
  from stage_counts
)
select
  current_stage.event_day,
  current_stage.stage_order,
  current_stage.stage,
  current_stage.sessions,
  previous_count.sessions as previous_stage_sessions,
  coalesce(transitions.sessions_from_previous_stage, 0) as sessions_from_previous_stage,
  round(
    100.0 * coalesce(transitions.sessions_from_previous_stage, 0)::numeric /
    nullif(previous_count.sessions, 0),
    2
  ) as conversion_from_previous_stage_pct
from named_stages current_stage
left join stage_counts previous_count
  on previous_count.event_day = current_stage.event_day
 and previous_count.stage_order = current_stage.stage_order - 1
left join stage_transitions transitions
  on transitions.event_day = current_stage.event_day
 and transitions.stage_order = current_stage.stage_order
where lower(auth.jwt() ->> 'email') in (
  'gabrieldejesuskk@gmail.com',
  'alemoreira2236@gmail.com'
);

revoke all on public.vantta_funnel_aggregate from public, anon, authenticated;
revoke all on public.vantta_funnel_stage_conversion from public, anon, authenticated;
grant select on public.vantta_funnel_aggregate to authenticated;
grant select on public.vantta_funnel_stage_conversion to authenticated;


-- Evolução idempotente para instalações que já executaram a versão anterior.
alter table public.vantta_funnel_events add column if not exists payment_method text;
alter table public.vantta_funnel_events drop constraint if exists vantta_funnel_events_event_name_check;
alter table public.vantta_funnel_events add constraint vantta_funnel_events_event_name_check check (event_name in (
  'page_view','plans_cta_clicked','benefits_cta_clicked','contact_cta_clicked',
  'plan_cta_clicked','checkout_started','plan_selected','payment_method_selected',
  'checkout_ready','pix_checkout_opened','pix_gateway_attempt','pix_gateway_fallback','pix_checkout_unavailable'
));
alter table public.vantta_funnel_events drop constraint if exists vantta_funnel_events_payment_method_check;
alter table public.vantta_funnel_events add constraint vantta_funnel_events_payment_method_check
  check (payment_method is null or payment_method in ('pix','cartao','boleto'));

-- Somente agregados são retornados; session_id nunca sai da função.
create or replace function public.vantta_funnel_summary(p_days integer default 30)
returns table (
  stage_order integer,
  stage text,
  sessions bigint,
  previous_stage_sessions bigint,
  sessions_from_previous_stage bigint,
  conversion_from_previous_stage_pct numeric
)
language sql stable security definer
set search_path = pg_catalog, public, auth
as $$
  with authorized_admin as (
    select 1 where lower(coalesce(auth.jwt() ->> 'email', '')) in (
      'gabrieldejesuskk@gmail.com','alemoreira2236@gmail.com'
    )
  ),
  per_session as (
    select e.session_id,
      min(e.created_at) filter (where e.event_name = 'page_view') as visits_at,
      min(e.created_at) filter (where e.event_name = 'plan_cta_clicked') as plan_click_at,
      min(e.created_at) filter (where e.event_name = 'checkout_started') as checkout_start_at,
      min(e.created_at) filter (where e.event_name = 'plan_selected') as plan_selected_at,
      min(e.created_at) filter (where e.event_name = 'payment_method_selected') as payment_selected_at,
      min(e.created_at) filter (where e.event_name = 'checkout_ready') as checkout_ready_at,
      min(e.created_at) filter (where e.event_name = 'pix_checkout_opened') as pix_opened_at
    from public.vantta_funnel_events e
    where e.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 90)))
      and e.event_name in ('page_view','plan_cta_clicked','checkout_started','plan_selected',
        'payment_method_selected','checkout_ready','pix_checkout_opened')
    group by e.session_id
  ),
  counts as (
    select 1 stage_order, 'Visitas'::text stage,
      count(*) filter (where visits_at is not null)::bigint sessions, 0::bigint previous_stage_sessions,
      0::bigint sessions_from_previous_stage from per_session
    union all
    select 2, 'Clique em contratar', count(*) filter (where plan_click_at is not null)::bigint,
      count(*) filter (where visits_at is not null)::bigint,
      count(*) filter (where plan_click_at > visits_at)::bigint from per_session
    union all
    select 3, 'Início da contratação', count(*) filter (where checkout_start_at is not null)::bigint,
      count(*) filter (where plan_click_at is not null)::bigint,
      count(*) filter (where checkout_start_at > plan_click_at)::bigint from per_session
    union all
    select 4, 'Plano selecionado', count(*) filter (where plan_selected_at is not null)::bigint,
      count(*) filter (where checkout_start_at is not null)::bigint,
      count(*) filter (where plan_selected_at > checkout_start_at)::bigint from per_session
    union all
    select 5, 'Pagamento selecionado', count(*) filter (where payment_selected_at is not null)::bigint,
      count(*) filter (where plan_selected_at is not null)::bigint,
      count(*) filter (where payment_selected_at > plan_selected_at)::bigint from per_session
    union all
    select 6, 'Checkout pronto', count(*) filter (where checkout_ready_at is not null)::bigint,
      count(*) filter (where payment_selected_at is not null)::bigint,
      count(*) filter (where checkout_ready_at > payment_selected_at)::bigint from per_session
    union all
    select 7, 'Checkout Pix aberto', count(*) filter (where pix_opened_at is not null)::bigint,
      count(*) filter (where checkout_ready_at is not null)::bigint,
      count(*) filter (where pix_opened_at > checkout_ready_at)::bigint from per_session
  )
  select c.stage_order, c.stage, c.sessions, c.previous_stage_sessions, c.sessions_from_previous_stage,
    round(100.0 * c.sessions_from_previous_stage::numeric / nullif(c.previous_stage_sessions, 0), 2)
  from counts c cross join authorized_admin order by c.stage_order;
$$;
revoke all on function public.vantta_funnel_summary(integer) from public, anon;
grant execute on function public.vantta_funnel_summary(integer) to authenticated;
),
  payment_method text null,
  created_at timestamptz not null default now()
);

create index if not exists vantta_funnel_events_created_idx
  on public.vantta_funnel_events (created_at desc);
create index if not exists vantta_funnel_events_stage_idx
  on public.vantta_funnel_events (event_name, created_at desc);
create index if not exists vantta_funnel_events_session_idx
  on public.vantta_funnel_events (session_id, created_at desc);

alter table public.vantta_funnel_events enable row level security;
revoke all on public.vantta_funnel_events from anon, authenticated;
grant insert on public.vantta_funnel_events to anon;

drop policy if exists "Publico registra eventos anonimos validados" on public.vantta_funnel_events;
create policy "Publico registra eventos anonimos validados"
  on public.vantta_funnel_events
  for insert to anon
  with check (
    event_name in (
      'page_view','plans_cta_clicked','benefits_cta_clicked','contact_cta_clicked',
      'plan_cta_clicked','checkout_started','plan_selected','payment_method_selected',
      'checkout_ready','pix_checkout_opened','pix_gateway_attempt','pix_gateway_fallback','pix_checkout_unavailable'
    )
    and route ~ '^/[A-Za-z0-9/_-]{0,100}$'
  );

-- ADM recebe apenas agregados; não há SELECT público nem leitura individual dos eventos.
create or replace view public.vantta_funnel_aggregate
with (security_barrier = true) as
select
  date_trunc('day', e.created_at)::date as event_day,
  e.event_name,
  e.route,
  e.plan,
  e.gateway,
  count(*)::bigint as event_count,
  count(distinct e.session_id)::bigint as sessions,
  round(
    100.0 * count(distinct e.session_id)::numeric /
    nullif((
      select count(distinct pv.session_id)
      from public.vantta_funnel_events pv
      where pv.event_name = 'page_view'
        and pv.created_at::date = e.created_at::date
    ), 0),
    2
  ) as conversion_from_daily_visitors_pct
from public.vantta_funnel_events e
where lower(auth.jwt() ->> 'email') in (
  'gabrieldejesuskk@gmail.com',
  'alemoreira2236@gmail.com'
)
group by date_trunc('day', e.created_at)::date, e.event_name, e.route, e.plan, e.gateway;

create or replace view public.vantta_funnel_stage_conversion
with (security_barrier = true) as
with session_stage as (
  select distinct
    date_trunc('day', created_at)::date as event_day,
    session_id,
    case
      when event_name = 'page_view' then 1
      when event_name = 'plan_cta_clicked' then 2
      when event_name = 'checkout_started' then 3
      when event_name = 'plan_selected' then 4
      when event_name = 'payment_method_selected' then 5
      when event_name = 'checkout_ready' then 6
      when event_name = 'pix_checkout_opened' then 7
    end as stage_order
  from public.vantta_funnel_events
), stage_counts as (
  select event_day, stage_order, count(*)::bigint as sessions
  from session_stage
  where stage_order is not null
  group by event_day, stage_order
), stage_transitions as (
  select current_stage.event_day, current_stage.stage_order,
         count(*)::bigint as sessions_from_previous_stage
  from session_stage current_stage
  join session_stage previous_stage
    on previous_stage.event_day = current_stage.event_day
   and previous_stage.session_id = current_stage.session_id
   and previous_stage.stage_order = current_stage.stage_order - 1
  where current_stage.stage_order is not null
  group by current_stage.event_day, current_stage.stage_order
), named_stages as (
  select
    event_day,
    stage_order,
    case stage_order
      when 1 then 'Visitas'
      when 2 then 'Clique em contratar'
      when 3 then 'Início da contratação'
      when 4 then 'Plano selecionado'
      when 5 then 'Pagamento selecionado'
      when 6 then 'Checkout pronto'
      when 7 then 'Checkout Pix aberto'
    end as stage,
    sessions
  from stage_counts
)
select
  current_stage.event_day,
  current_stage.stage_order,
  current_stage.stage,
  current_stage.sessions,
  previous_count.sessions as previous_stage_sessions,
  coalesce(transitions.sessions_from_previous_stage, 0) as sessions_from_previous_stage,
  round(
    100.0 * coalesce(transitions.sessions_from_previous_stage, 0)::numeric /
    nullif(previous_count.sessions, 0),
    2
  ) as conversion_from_previous_stage_pct
from named_stages current_stage
left join stage_counts previous_count
  on previous_count.event_day = current_stage.event_day
 and previous_count.stage_order = current_stage.stage_order - 1
left join stage_transitions transitions
  on transitions.event_day = current_stage.event_day
 and transitions.stage_order = current_stage.stage_order
where lower(auth.jwt() ->> 'email') in (
  'gabrieldejesuskk@gmail.com',
  'alemoreira2236@gmail.com'
);

revoke all on public.vantta_funnel_aggregate from public, anon, authenticated;
revoke all on public.vantta_funnel_stage_conversion from public, anon, authenticated;
grant select on public.vantta_funnel_aggregate to authenticated;
grant select on public.vantta_funnel_stage_conversion to authenticated;
),
  payment_method text null check (payment_method is null or payment_method in ('pix','cartao','boleto')),
  created_at timestamptz not null default now()
);

create index if not exists vantta_funnel_events_created_idx
  on public.vantta_funnel_events (created_at desc);
create index if not exists vantta_funnel_events_stage_idx
  on public.vantta_funnel_events (event_name, created_at desc);
create index if not exists vantta_funnel_events_session_idx
  on public.vantta_funnel_events (session_id, created_at desc);

alter table public.vantta_funnel_events enable row level security;
revoke all on public.vantta_funnel_events from anon, authenticated;
grant insert on public.vantta_funnel_events to anon;

drop policy if exists "Publico registra eventos anonimos validados" on public.vantta_funnel_events;
create policy "Publico registra eventos anonimos validados"
  on public.vantta_funnel_events
  for insert to anon
  with check (
    event_name in (
      'page_view','plans_cta_clicked','benefits_cta_clicked','contact_cta_clicked',
      'plan_cta_clicked','checkout_started','plan_selected','payment_method_selected',
      'checkout_ready','pix_checkout_opened','pix_gateway_attempt','pix_gateway_fallback','pix_checkout_unavailable'
    )
    and route ~ '^/[A-Za-z0-9/_-]{0,100}$'
  );

-- ADM recebe apenas agregados; não há SELECT público nem leitura individual dos eventos.
create or replace view public.vantta_funnel_aggregate
with (security_barrier = true) as
select
  date_trunc('day', e.created_at)::date as event_day,
  e.event_name,
  e.route,
  e.plan,
  e.gateway,
  count(*)::bigint as event_count,
  count(distinct e.session_id)::bigint as sessions,
  round(
    100.0 * count(distinct e.session_id)::numeric /
    nullif((
      select count(distinct pv.session_id)
      from public.vantta_funnel_events pv
      where pv.event_name = 'page_view'
        and pv.created_at::date = e.created_at::date
    ), 0),
    2
  ) as conversion_from_daily_visitors_pct
from public.vantta_funnel_events e
where lower(auth.jwt() ->> 'email') in (
  'gabrieldejesuskk@gmail.com',
  'alemoreira2236@gmail.com'
)
group by date_trunc('day', e.created_at)::date, e.event_name, e.route, e.plan, e.gateway;

create or replace view public.vantta_funnel_stage_conversion
with (security_barrier = true) as
with session_stage as (
  select distinct
    date_trunc('day', created_at)::date as event_day,
    session_id,
    case
      when event_name = 'page_view' then 1
      when event_name = 'plan_cta_clicked' then 2
      when event_name = 'checkout_started' then 3
      when event_name = 'plan_selected' then 4
      when event_name = 'payment_method_selected' then 5
      when event_name = 'checkout_ready' then 6
      when event_name = 'pix_checkout_opened' then 7
    end as stage_order
  from public.vantta_funnel_events
), stage_counts as (
  select event_day, stage_order, count(*)::bigint as sessions
  from session_stage
  where stage_order is not null
  group by event_day, stage_order
), stage_transitions as (
  select current_stage.event_day, current_stage.stage_order,
         count(*)::bigint as sessions_from_previous_stage
  from session_stage current_stage
  join session_stage previous_stage
    on previous_stage.event_day = current_stage.event_day
   and previous_stage.session_id = current_stage.session_id
   and previous_stage.stage_order = current_stage.stage_order - 1
  where current_stage.stage_order is not null
  group by current_stage.event_day, current_stage.stage_order
), named_stages as (
  select
    event_day,
    stage_order,
    case stage_order
      when 1 then 'Visitas'
      when 2 then 'Clique em contratar'
      when 3 then 'Início da contratação'
      when 4 then 'Plano selecionado'
      when 5 then 'Pagamento selecionado'
      when 6 then 'Checkout pronto'
      when 7 then 'Checkout Pix aberto'
    end as stage,
    sessions
  from stage_counts
)
select
  current_stage.event_day,
  current_stage.stage_order,
  current_stage.stage,
  current_stage.sessions,
  previous_count.sessions as previous_stage_sessions,
  coalesce(transitions.sessions_from_previous_stage, 0) as sessions_from_previous_stage,
  round(
    100.0 * coalesce(transitions.sessions_from_previous_stage, 0)::numeric /
    nullif(previous_count.sessions, 0),
    2
  ) as conversion_from_previous_stage_pct
from named_stages current_stage
left join stage_counts previous_count
  on previous_count.event_day = current_stage.event_day
 and previous_count.stage_order = current_stage.stage_order - 1
left join stage_transitions transitions
  on transitions.event_day = current_stage.event_day
 and transitions.stage_order = current_stage.stage_order
where lower(auth.jwt() ->> 'email') in (
  'gabrieldejesuskk@gmail.com',
  'alemoreira2236@gmail.com'
);

revoke all on public.vantta_funnel_aggregate from public, anon, authenticated;
revoke all on public.vantta_funnel_stage_conversion from public, anon, authenticated;
grant select on public.vantta_funnel_aggregate to authenticated;
grant select on public.vantta_funnel_stage_conversion to authenticated;


-- Evolução idempotente para instalações que já executaram a versão anterior.
alter table public.vantta_funnel_events add column if not exists payment_method text;
alter table public.vantta_funnel_events drop constraint if exists vantta_funnel_events_event_name_check;
alter table public.vantta_funnel_events add constraint vantta_funnel_events_event_name_check check (event_name in (
  'page_view','plans_cta_clicked','benefits_cta_clicked','contact_cta_clicked',
  'plan_cta_clicked','checkout_started','plan_selected','payment_method_selected',
  'checkout_ready','pix_checkout_opened','pix_gateway_attempt','pix_gateway_fallback','pix_checkout_unavailable'
));
alter table public.vantta_funnel_events drop constraint if exists vantta_funnel_events_payment_method_check;
alter table public.vantta_funnel_events add constraint vantta_funnel_events_payment_method_check
  check (payment_method is null or payment_method in ('pix','cartao','boleto'));

-- Somente agregados são retornados; session_id nunca sai da função.
create or replace function public.vantta_funnel_summary(p_days integer default 30)
returns table (
  stage_order integer,
  stage text,
  sessions bigint,
  previous_stage_sessions bigint,
  sessions_from_previous_stage bigint,
  conversion_from_previous_stage_pct numeric
)
language sql stable security definer
set search_path = pg_catalog, public, auth
as $$
  with authorized_admin as (
    select 1 where lower(coalesce(auth.jwt() ->> 'email', '')) in (
      'gabrieldejesuskk@gmail.com','alemoreira2236@gmail.com'
    )
  ),
  per_session as (
    select e.session_id,
      min(e.created_at) filter (where e.event_name = 'page_view') as visits_at,
      min(e.created_at) filter (where e.event_name = 'plan_cta_clicked') as plan_click_at,
      min(e.created_at) filter (where e.event_name = 'checkout_started') as checkout_start_at,
      min(e.created_at) filter (where e.event_name = 'plan_selected') as plan_selected_at,
      min(e.created_at) filter (where e.event_name = 'payment_method_selected') as payment_selected_at,
      min(e.created_at) filter (where e.event_name = 'checkout_ready') as checkout_ready_at,
      min(e.created_at) filter (where e.event_name = 'pix_checkout_opened') as pix_opened_at
    from public.vantta_funnel_events e
    where e.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 90)))
      and e.event_name in ('page_view','plan_cta_clicked','checkout_started','plan_selected',
        'payment_method_selected','checkout_ready','pix_checkout_opened')
    group by e.session_id
  ),
  counts as (
    select 1 stage_order, 'Visitas'::text stage,
      count(*) filter (where visits_at is not null)::bigint sessions, 0::bigint previous_stage_sessions,
      0::bigint sessions_from_previous_stage from per_session
    union all
    select 2, 'Clique em contratar', count(*) filter (where plan_click_at is not null)::bigint,
      count(*) filter (where visits_at is not null)::bigint,
      count(*) filter (where plan_click_at > visits_at)::bigint from per_session
    union all
    select 3, 'Início da contratação', count(*) filter (where checkout_start_at is not null)::bigint,
      count(*) filter (where plan_click_at is not null)::bigint,
      count(*) filter (where checkout_start_at > plan_click_at)::bigint from per_session
    union all
    select 4, 'Plano selecionado', count(*) filter (where plan_selected_at is not null)::bigint,
      count(*) filter (where checkout_start_at is not null)::bigint,
      count(*) filter (where plan_selected_at > checkout_start_at)::bigint from per_session
    union all
    select 5, 'Pagamento selecionado', count(*) filter (where payment_selected_at is not null)::bigint,
      count(*) filter (where plan_selected_at is not null)::bigint,
      count(*) filter (where payment_selected_at > plan_selected_at)::bigint from per_session
    union all
    select 6, 'Checkout pronto', count(*) filter (where checkout_ready_at is not null)::bigint,
      count(*) filter (where payment_selected_at is not null)::bigint,
      count(*) filter (where checkout_ready_at > payment_selected_at)::bigint from per_session
    union all
    select 7, 'Checkout Pix aberto', count(*) filter (where pix_opened_at is not null)::bigint,
      count(*) filter (where checkout_ready_at is not null)::bigint,
      count(*) filter (where pix_opened_at > checkout_ready_at)::bigint from per_session
  )
  select c.stage_order, c.stage, c.sessions, c.previous_stage_sessions, c.sessions_from_previous_stage,
    round(100.0 * c.sessions_from_previous_stage::numeric / nullif(c.previous_stage_sessions, 0), 2)
  from counts c cross join authorized_admin order by c.stage_order;
$$;
revoke all on function public.vantta_funnel_summary(integer) from public, anon;
grant execute on function public.vantta_funnel_summary(integer) to authenticated;
