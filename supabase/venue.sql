-- Venue of the show: name, address and one plan file (picture or PDF).
-- Lives in its own small table (one row per project) so project managers can edit it, not only the project owner.
-- It is shown as the first card on the Resources page. Everyone in the project can see it; only managers change it.
--
-- (An earlier version put these three columns on the projects table; they were never used for real data.)

alter table public.projects
  drop column if exists venue_name,
  drop column if exists venue_address,
  drop column if exists venue_plan;

create table if not exists public.project_venue (
  project_id uuid primary key references public.projects(id) on delete cascade,
  venue_name text,
  venue_address text,
  venue_plan jsonb,        -- { "path": "<project id>/<random>/<file name>", "name": "...", "type": "image/png" }
  updated_at timestamptz not null default now()
);

alter table public.project_venue enable row level security;

create policy "Members see the venue" on public.project_venue
  for select using (public.is_project_member(project_id));
create policy "Managers add the venue" on public.project_venue
  for insert with check (public.is_project_manager(project_id));
create policy "Managers change the venue" on public.project_venue
  for update using (public.is_project_manager(project_id)) with check (public.is_project_manager(project_id));
create policy "Managers remove the venue" on public.project_venue
  for delete using (public.is_project_manager(project_id));

-- Private folder for the plan. Files are stored as <project id>/<random id>/<file name>. 10 MB; pictures and PDF only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'venue-plans', 'venue-plans', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'application/pdf']
)
on conflict (id) do nothing;

-- (The folder and its four access rules already exist from the first version; nothing more to add for them.)
