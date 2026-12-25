-- Costume measurements: one row per cast member per project.
-- Values are always saved in centimetres (the app converts to inches for display).
-- Only project managers (and the project owner) and the people "in charge" of a worn
-- section (Costumes) can see or change them.

-- Am I in charge of a section whose items are worn (Costumes)?
create or replace function public.is_costumes_in_charge(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_member_id(pid) is not null and exists (
    select 1 from equipment_sections s
    where s.project_id = pid
      and s.is_worn
      and public.my_member_id(pid) = any(s.in_charge_ids)
  );
$$;

create table if not exists public.costume_measurements (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  member_id uuid not null references public.project_members(id) on delete cascade,
  measures jsonb not null default '{}',   -- { "head": 57, "shoe": "7-7.5", ... }
  notes text not null default '',
  measured_on date,
  updated_by uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  unique (project_id, member_id)
);

alter table public.costume_measurements enable row level security;

create policy "Managers and costumes in charge see measurements" on public.costume_measurements
  for select using (public.is_project_manager(project_id) or public.is_costumes_in_charge(project_id));
create policy "Managers and costumes in charge add measurements" on public.costume_measurements
  for insert with check (public.is_project_manager(project_id) or public.is_costumes_in_charge(project_id));
create policy "Managers and costumes in charge change measurements" on public.costume_measurements
  for update using (public.is_project_manager(project_id) or public.is_costumes_in_charge(project_id))
  with check (public.is_project_manager(project_id) or public.is_costumes_in_charge(project_id));
create policy "Managers and costumes in charge delete measurements" on public.costume_measurements
  for delete using (public.is_project_manager(project_id) or public.is_costumes_in_charge(project_id));
