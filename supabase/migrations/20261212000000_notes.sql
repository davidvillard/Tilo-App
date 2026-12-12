-- Notas del hogar: cosas para tener apuntadas que no son tareas (la talla de zapatos de alguien,
-- el código del portal, una receta…). Las ve y las edita todo el hogar. Se pueden fijar arriba.

create table public.notes (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title        text not null default '' check (length(title) <= 200),
  body         text not null default '' check (length(body) <= 10000),
  pinned       boolean not null default false,
  created_by   uuid references auth.users(id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- Una nota vacía no sirve: hace falta título o texto.
  constraint notes_not_empty check (length(btrim(title)) > 0 or length(btrim(body)) > 0)
);
create index notes_household on public.notes (household_id);

alter table public.notes enable row level security;
create policy "miembros gestionan notes" on public.notes for all
  using (is_member(household_id)) with check (is_member(household_id));

alter publication supabase_realtime add table public.notes;
