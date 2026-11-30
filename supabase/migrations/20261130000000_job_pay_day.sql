-- Día del mes en que se cobra cada trabajo (1–31; null = sin fijar, se da por cobrado).
-- Con él, Inicio separa lo ya cobrado de lo que falta por cobrar este mes.
alter table public.jobs
  add column pay_day smallint check (pay_day between 1 and 31);
