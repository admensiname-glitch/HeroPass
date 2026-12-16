-- Painel ADM Vantta: anexos (imagem/áudio) na aba Jarvis.
-- Gabriel anexa imagem ou grava áudio no painel; o Jarvis baixa pelo
-- conector (chave de serviço), vê/ouve e pode responder com anexo.
-- Bucket PRIVADO: anon sem acesso; só e-mails ADM logados (RLS) leem/
-- enviam/apagam. Exibição no painel só por URL assinada de 1h.
-- Rodar no Supabase Dashboard > SQL Editor (projeto HeroPass
-- wiulegwshqyqssnkmlbf), depois de painel-adm-jarvis.sql. Idempotente.

alter table public.vantta_jarvis_mensagens
  add column if not exists anexo_path text,
  add column if not exists anexo_tipo text
    check (anexo_tipo is null or anexo_tipo in ('imagem', 'audio')),
  add column if not exists anexo_nome text
    check (anexo_nome is null or char_length(anexo_nome) <= 200),
  add column if not exists anexo_mime text
    check (anexo_mime is null or char_length(anexo_mime) <= 100),
  add column if not exists anexo_tamanho bigint
    check (anexo_tamanho is null or (anexo_tamanho > 0 and anexo_tamanho <= 10485760)),
  add column if not exists resposta_anexo_path text,
  add column if not exists resposta_anexo_tipo text
    check (resposta_anexo_tipo is null or resposta_anexo_tipo in ('imagem', 'audio')),
  add column if not exists resposta_anexo_nome text
    check (resposta_anexo_nome is null or char_length(resposta_anexo_nome) <= 200),
  add column if not exists resposta_anexo_mime text
    check (resposta_anexo_mime is null or char_length(resposta_anexo_mime) <= 100),
  add column if not exists resposta_anexo_tamanho bigint
    check (resposta_anexo_tamanho is null or (resposta_anexo_tamanho > 0 and resposta_anexo_tamanho <= 10485760));

-- Anexo só existe inteiro (path+tipo juntos) e com nome de arquivo simples
-- gerado pelo painel (<uuid>.<ext>), sem pasta nem travessia de caminho.
alter table public.vantta_jarvis_mensagens
  drop constraint if exists vantta_jarvis_anexo_coerente;
alter table public.vantta_jarvis_mensagens
  add constraint vantta_jarvis_anexo_coerente check (
    (anexo_path is null and anexo_tipo is null)
    or (anexo_path ~ '^[0-9a-fA-F-]{36}\.(jpg|png|webp|gif|heic|heif|webm|ogg|m4a|mp3|wav|aac)$'
        and anexo_tipo is not null)
  );
alter table public.vantta_jarvis_mensagens
  drop constraint if exists vantta_jarvis_resposta_anexo_coerente;
alter table public.vantta_jarvis_mensagens
  add constraint vantta_jarvis_resposta_anexo_coerente check (
    (resposta_anexo_path is null and resposta_anexo_tipo is null)
    or (resposta_anexo_path ~ '^[0-9a-fA-F-]{36}\.(jpg|png|webp|gif|heic|heif|webm|ogg|m4a|mp3|wav|aac)$'
        and resposta_anexo_tipo is not null)
  );

-- Trava anti-fraude: admin logado nunca forja anexo de resposta do Jarvis.
create or replace function public.vantta_jarvis_guard()
returns trigger language plpgsql as $$
begin
  if auth.role() = 'authenticated' then
    if tg_op = 'INSERT' then
      new.autor_tipo := 'admin';
      new.autor_email := lower(auth.jwt() ->> 'email');
      new.status := 'pendente';
      new.resposta := null;
      new.resposta_anexo_path := null;
      new.resposta_anexo_tipo := null;
      new.resposta_anexo_nome := null;
      new.resposta_anexo_mime := null;
      new.resposta_anexo_tamanho := null;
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
      new.resposta_anexo_path := old.resposta_anexo_path;
      new.resposta_anexo_tipo := old.resposta_anexo_tipo;
      new.resposta_anexo_nome := old.resposta_anexo_nome;
      new.resposta_anexo_mime := old.resposta_anexo_mime;
      new.resposta_anexo_tamanho := old.resposta_anexo_tamanho;
      new.tentativas := old.tentativas;
      new.iniciado_em := old.iniciado_em;
      new.concluido_em := old.concluido_em;
    end if;
  end if;
  return new;
end $$;

-- Bucket privado, até 10 MB, só imagem/áudio.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'jarvis-anexos', 'jarvis-anexos', false, 10485760,
  array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif',
        'audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav','audio/x-m4a','audio/aac']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- RLS do Storage: só os e-mails ADM. Anon e demais logados: nada.
drop policy if exists "Admins leem anexos Jarvis" on storage.objects;
create policy "Admins leem anexos Jarvis"
  on storage.objects for select to authenticated
  using (bucket_id = 'jarvis-anexos'
    and lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'));

drop policy if exists "Admins enviam anexos Jarvis" on storage.objects;
create policy "Admins enviam anexos Jarvis"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'jarvis-anexos'
    and lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'));

drop policy if exists "Admins apagam anexos Jarvis" on storage.objects;
create policy "Admins apagam anexos Jarvis"
  on storage.objects for delete to authenticated
  using (bucket_id = 'jarvis-anexos'
    and lower(auth.jwt() ->> 'email') in ('gabrieldejesuskk@gmail.com', 'alemoreira2236@gmail.com'));
