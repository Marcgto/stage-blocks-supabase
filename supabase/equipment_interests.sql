-- ============================================
-- STAGE BLOCKS - "I'M INTERESTED" ON LENDING OFFERS
-- Apply once, after supabase/equipment_requests.sql.
-- Everyone in the project can see who is interested; people add or remove
-- their own name; project managers can remove any. Nothing existing changes.
-- ============================================

create table if not exists public.equipment_interests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  offer_id uuid not null references public.equipment_offers(id) on delete cascade,
  member_id uuid,                                  -- project_members id
  person_name text,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (offer_id, created_by)
);

alter table public.equipment_interests enable row level security;

create policy "Members read interests" on public.equipment_interests
  for select using (public.is_project_member(project_id));
create policy "Members add own interest" on public.equipment_interests
  for insert with check (public.is_project_member(project_id) and created_by = auth.uid());
create policy "Own or manager remove interest" on public.equipment_interests
  for delete using (created_by = auth.uid() or public.is_project_manager(project_id));
