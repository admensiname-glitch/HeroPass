-- Vantta ADM: registra a data efetiva de pagamento para ativações e renovações.
-- Idempotente. Executar no Supabase Dashboard > SQL Editor do projeto HeroPass.
alter table public.heropass_cadastros
  add column if not exists pago_em timestamptz;
