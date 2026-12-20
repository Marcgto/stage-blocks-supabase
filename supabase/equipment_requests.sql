-- ============================================
-- STAGE BLOCKS - EQUIPMENT REQUESTS AND LENDING
-- Apply once, after supabase/equipment.sql.
--
-- 1. Requests ("looking for a black hat") and offers ("I have one")
--    Everyone in the project can read and post; people edit/delete their own;
--    project managers can edit/delete any.
-- 2. Items get an owner and three checks: confirmed, brought, returned
--    (items are still changed by project managers only).
-- 3. Everyone in the project may upload a photo (before: managers only).
-- Nothing existing is deleted.
-- ============================================

create table if not exists public.equipment_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  note text,
  needed_by date,
  photos jsonb not null default '[]',
  member_id uuid,                                  -- who asked (project_members id)
  person_name text,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.equipment_offers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  request_id uuid references public.equipment_requests(id) on delete cascade, -- null = offered without a request
  title text not null,
  note text,
  bring_by date,
  photos jsonb not null default '[]',
  member_id uuid,                                  -- who offers it = the owner
  person_name text,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.equipment_items
  add column if not exists owner_ids uuid[] not null default '{}',
  add column if not exists owner_name text,
  add column if not exists confirmed boolean not null default false,
  add column if not exists brought boolean not null default false,
  add column if not exists returned boolean not null default false;

alter table public.equipment_requests enable row level security;
alter table public.equipment_offers enable row level security;

create policy "Members read requests" on public.equipment_requests
  for select using (public.is_project_member(project_id));
create policy "Members add requests" on public.equipment_requests
  for insert with check (public.is_project_member(project_id) and created_by = auth.uid());
create policy "Own or manager edit requests" on public.equipment_requests
  for update using (created_by = auth.uid() or public.is_project_manager(project_id))
  with check (public.is_project_member(project_id));
create policy "Own or manager delete requests" on public.equipment_requests
  for delete using (created_by = auth.uid() or public.is_project_manager(project_id));

create policy "Members read offers" on public.equipment_offers
  for select using (public.is_project_member(project_id));
create policy "Members add offers" on public.equipment_offers
  for insert with check (public.is_project_member(project_id) and created_by = auth.uid());
create policy "Own or manager edit offers" on public.equipment_offers
  for update using (created_by = auth.uid() or public.is_project_manager(project_id))
  with check (public.is_project_member(project_id));
create policy "Own or manager delete offers" on public.equipment_offers
  for delete using (created_by = auth.uid() or public.is_project_manager(project_id));

create policy "Members upload equipment photos" on storage.objects
  for insert with check (bucket_id = 'equipment-photos' and public.is_project_member(((storage.foldername(name))[1])::uuid));
create policy "Uploaders delete own equipment photos" on storage.objects
  for delete using (bucket_id = 'equipment-photos' and owner_id = auth.uid()::text);
