-- Cakto webhook: marcador idempotente de transações no cadastro.
-- Idempotente. Executar no Supabase Dashboard > SQL Editor do projeto HeroPass.
alter table public.heropass_cadastros
  add column if not exists observacoes text;
