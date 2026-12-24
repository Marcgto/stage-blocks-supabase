-- ============================================
-- STAGE BLOCKS - PEOPLE "IN CHARGE" OF AN EQUIPMENT SECTION
-- Apply once, after equipment.sql and equipment_requests.sql.
-- Someone listed as "in charge" of a section can add, edit and delete the items
-- in that section only (like a project manager, but for that section).
-- They can also remove a request or offer once it is approved into the Inventory.
-- They cannot rename or delete the section, or change who is in charge of it.
-- Nothing existing is changed or deleted.
-- ============================================

-- Am I in charge of this section?
create or replace function public.is_section_in_charge(pid uuid, sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_member_id(pid) is not null and exists (
    select 1 from equipment_sections s
    where s.id = sid and s.project_id = pid
      and public.my_member_id(pid) = any(s.in_charge_ids)
  );
$$;

-- Am I in charge of at least one section of this project?
create or replace function public.is_any_section_in_charge(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_member_id(pid) is not null and exists (
    select 1 from equipment_sections s
    where s.project_id = pid
      and public.my_member_id(pid) = any(s.in_charge_ids)
  );
$$;

create policy "In charge change items in their section" on public.equipment_items
  for all using (public.is_section_in_charge(project_id, section_id))
  with check (public.is_section_in_charge(project_id, section_id));

create policy "In charge remove approved requests" on public.equipment_requests
  for delete using (public.is_any_section_in_charge(project_id));
create policy "In charge remove approved offers" on public.equipment_offers
  for delete using (public.is_any_section_in_charge(project_id));

-- Photos for their items (members can already upload; this lets them remove photos they did not upload)
create policy "In charge delete equipment photos" on storage.objects
  for delete using (bucket_id = 'equipment-photos' and public.is_any_section_in_charge(((storage.foldername(name))[1])::uuid));
