-- Painel ADM Vantta: Jarvis dentro do ADM (pedido de Gabriel em 2026-12-15).
-- Gabriel manda mensagem pelo painel; a rodada consolidada de 8 min lê,
-- marca trabalhando, executa o que já está autorizado e responde no painel.
-- Rodar no Supabase Dashboard > SQL Editor (projeto HeroPass wiulegwshqyqssnkmlbf).
-- Idempotente. RLS: só os e-mails ADM; anon sem acesso. Jarvis acessa pela
-- chave de serviço do conector (fora do navegador), nunca pela anon key.
-- Nenhum segredo nesta tabela: nunca colar senha/código numa mensagem.

create table if not exists public.vantta_jarvis_mensagens (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.vantta_jarvis_mensagens(id) on delete set null,
  autor_tipo text not null default 'admin'
    check (autor_tipo in ('admin', 'jarvis')),
  autor_email text,
  mensagem text not null check (char_length(btrim(mensagem)) between 1 and 4000),
  status text not null default 'pendente'
    check (status in ('pendente', 'trabalhando', 'pronto')),
  prioridade text not null default 'normal'
    check (prioridade in ('normal', 'alta')),
  -- Contexto opcional de onde Gabriel estava: {"aba":"contatos","cadastro_id":"..."}
  contexto jsonb not null default '{}'::jsonb,
  resposta text check (resposta is null or char_length(resposta) <= 8000),
  tentativas integer not null default 0,
  ultimo_erro text,
  iniciado_em timestamptz,
  concluido_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vantta_jarvis_mensagens_status_idx
  on public.vantta_jarvis_mensagens (status, prioridade, created_at);
create index if not exists vantta_jarvis_mensagens_created_idx
  on public.vantta_jarvis_mensagens (created_at desc);

-- updated_at automático.
create or replace function public.vantta_jarvis_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists vantta_jarvis_touch_trg on public.vantta_jarvis_mensagens;
create trigger vantta_jarvis_touch_trg
  before update on public.vantta_jarvis_mensagens
  for each row execute function public.vantta_jarvis_touch();

-- Trava anti-fraude no navegador: admin logado só CRIA pedido pendente em
-- nome do próprio e-mail e só EDITA o texto enquanto pendente. Quem muda
-- status/resposta é o Jarvis pela chave de serviço (auth.role() <> authenticated).
create or replace function public.vantta_jarvis_guard()
returns trigger language plpgsql as $$
begin
  if auth.role() = 'authenticated' then
    if tg_op = 'INSERT' then
      new.autor_tipo := 'admin';
      new.autor_email := lower(auth.jwt() ->> 'email');
      new.status := 'pendente';
      new.resposta := null;
      new.tentativas := 0;
      new.iniciado_em := null;
      new.concluido_em := null;
    elsif tg_op = 'UPDATE' then
      if old.status <> 'pendente' then
        raise exception 'Mensagem já em andamento não pode ser editada';
      end if;
      new.autor_tipo := old.autor_tipo;
      new.autor_email := old.autor_email;
      new.status := old.status;
      new.resposta := old.resposta;
      new.tentativas := old.tentativas;
      new.iniciado_em := old.iniciado_em;
      new.concluido_em := old.concluido_em;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists vantta_jarvis_guard_trg on public.vantta_jarvis_mensagens;
create trigger vantta_jarvis_guard_trg
  before insert or update on public.vantta_jarvis_mensagens
  for each row execute function public.vantta_jarvis_guard();

alter table public.vantta_jarvis_mensagens enable row level security;
revoke all on public.vantta_jarvis_mensagens from anon;
grant select, insert, update on public.vantta_jarvis_mensagens to authenticated;

drop policy if exists "Admins usam Jarvis ADM" on public.vantta_jarvis_mensagens;
create policy "Admins usam Jarvis ADM"
  on public.vantta_jarvis_mensagens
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
