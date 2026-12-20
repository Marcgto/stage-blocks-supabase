-- ============================================
-- STAGE BLOCKS - EQUIPMENT (costumes, props, gear)
-- Apply once. Needs supabase/communications.sql applied first (it creates the
-- is_project_member / is_project_manager helper checks).
--
-- 1. Sections (Costumes, Props, Equipment, plus any the project managers add)
-- 2. Items inside a section
-- 3. A private storage folder for item photos
-- Rules: everyone in the project can see; only the owner and project managers can change.
-- Nothing existing is modified or deleted.
-- ============================================

create table if not exists public.equipment_sections (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  is_worn boolean not null default false,       -- true = "Worn by", false = "Used by"
  in_charge_ids uuid[] not null default '{}',   -- project_members ids, default for every item
  created_at timestamptz not null default now(),
  unique (project_id, name)
);

create table if not exists public.equipment_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  section_id uuid not null references public.equipment_sections(id) on delete cascade,
  name text not null,
  note text,
  user_ids uuid[] not null default '{}',        -- who wears / uses it
  in_charge_ids uuid[],                         -- null = same as the section
  photos jsonb not null default '[]',           -- [{ path, name }]
  created_at timestamptz not null default now()
);

create index if not exists equipment_items_project_idx on public.equipment_items (project_id, section_id);

alter table public.equipment_sections enable row level security;
alter table public.equipment_items enable row level security;

create policy "Members read equipment sections" on public.equipment_sections
  for select using (public.is_project_member(project_id));
create policy "Managers change equipment sections" on public.equipment_sections
  for all using (public.is_project_manager(project_id))
  with check (public.is_project_manager(project_id));

create policy "Members read equipment items" on public.equipment_items
  for select using (public.is_project_member(project_id));
create policy "Managers change equipment items" on public.equipment_items
  for all using (public.is_project_manager(project_id))
  with check (public.is_project_manager(project_id));

-- Photos are stored as <project id>/<random id>/<file name>. Private, 10 MB max, pictures only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('equipment-photos', 'equipment-photos', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic'])
on conflict (id) do nothing;

create policy "Project members read equipment photos" on storage.objects
  for select using (bucket_id = 'equipment-photos' and public.is_project_member(((storage.foldername(name))[1])::uuid));
create policy "Managers upload equipment photos" on storage.objects
  for insert with check (bucket_id = 'equipment-photos' and public.is_project_manager(((storage.foldername(name))[1])::uuid));
create policy "Managers delete equipment photos" on storage.objects
  for delete using (bucket_id = 'equipment-photos' and public.is_project_manager(((storage.foldername(name))[1])::uuid));
