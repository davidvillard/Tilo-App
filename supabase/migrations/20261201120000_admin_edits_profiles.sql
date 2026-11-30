-- Los administradores también pueden editar el perfil (nombre, color…) de cualquier persona del hogar.
-- Nadie, ni un admin, puede cambiar a quién pertenece un perfil: user_id debe quedar igual o ser el tuyo.
drop policy "editar tu perfil o uno sin cuenta" on public.people;
create policy "editar tu perfil, uno sin cuenta o cualquiera si eres admin" on public.people
  for update using (is_member(household_id) and (user_id is null or user_id = auth.uid() or is_admin(household_id)))
  with check (is_member(household_id) and (user_id is null or user_id = auth.uid() or is_admin(household_id)));

-- Un admin no puede quitar ni reasignar la cuenta de un perfil ajeno al editarlo.
create or replace function public.keep_person_owner()
returns trigger language plpgsql set search_path = public as $$
begin
  -- Las funciones del servidor (sacar del hogar, borrar cuenta) sí pueden; solo se limita a los usuarios.
  if current_user in ('authenticated', 'anon') and new.user_id is distinct from old.user_id
     and not (old.user_id is null and new.user_id is not distinct from auth.uid())
     and not (old.user_id is not distinct from auth.uid() and new.user_id is null) then
    raise exception 'No puedes cambiar a quién pertenece este perfil';
  end if;
  return new;
end $$;
drop trigger if exists keep_person_owner on public.people;
create trigger keep_person_owner before update on public.people
  for each row execute function public.keep_person_owner();
