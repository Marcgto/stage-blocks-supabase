-- ============================================
-- STAGE BLOCKS - RESOURCES (links to Drive folders, group chats, etc.)
-- Needs the helper checks from communications.sql.
--   - project owners and project managers: read, add, edit, delete
--   - everyone else in the project: only reads links meant for their group
-- ============================================

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  url text not null check (url ~* '^https?://'),
  note text,
  -- Which groups see it: any of 'cast', 'crew', 'project_manager' (all three = everyone)
  visible_to text[] not null default '{cast,crew,project_manager}'
    check (cardinality(visible_to) > 0 and visible_to <@ array['cast','crew','project_manager']),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists resources_project_idx on public.resources (project_id, name);

alter table public.resources enable row level security;

create policy "Read resources"
on public.resources for select
using (
  public.is_project_manager(project_id)
  or exists (
    select 1 from public.project_members m
    where m.id = public.my_member_id(resources.project_id)
      and (
        ('cast' = any (visible_to) and 'cast' = any (m.tags))
        or ('crew' = any (visible_to) and exists (select 1 from unnest(m.tags) t where t like 'crew:%'))
      )
  )
);

create policy "Managers add resources"
on public.resources for insert
with check (public.is_project_manager(project_id));

create policy "Managers edit resources"
on public.resources for update
using (public.is_project_manager(project_id))
with check (public.is_project_manager(project_id));

create policy "Managers delete resources"
on public.resources for delete
using (public.is_project_manager(project_id));
