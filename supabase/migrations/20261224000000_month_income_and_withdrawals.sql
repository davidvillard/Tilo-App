-- Lo cobrado de verdad en un mes concreto, si no es lo habitual: {"2026-12": 900}.
alter table public.jobs
  add column month_amounts jsonb not null default '{}'::jsonb check (jsonb_typeof(month_amounts) = 'object');

-- Dinero sacado de la cuenta de ahorro para usarlo ese mes.
alter table public.month_plans add column withdrawn numeric(10,2) not null default 0 check (withdrawn >= 0);

-- Regalo apuntado desde «Nuevo gasto»: sin pagar cuenta como previsto en su mes. Los apuntados desde
-- Navidad siguen sin contar hasta comprarlos.
alter table public.expenses add column in_month boolean not null default false;
