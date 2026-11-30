-- Los administradores del hogar también pueden editar los trabajos (sueldos), horarios y listas de
-- deseos de cualquier persona del hogar, no solo los suyos y los de perfiles sin cuenta.
create or replace function public.can_edit_person(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from people
    where id = p and is_member(household_id)
      and (user_id is null or user_id = auth.uid() or is_admin(household_id)));
$$;
