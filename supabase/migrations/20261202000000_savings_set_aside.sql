-- Cuánto del objetivo de ahorro del mes ya se ha apartado de verdad (movido a la cuenta de ahorro).
alter table public.month_plans add column saved numeric(10,2) not null default 0 check (saved >= 0);
