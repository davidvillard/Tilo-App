-- Nómina que llega a final del mes anterior (por ejemplo, el 27 de noviembre es el sueldo de diciembre).
alter table public.jobs add column pay_ahead boolean not null default false;
