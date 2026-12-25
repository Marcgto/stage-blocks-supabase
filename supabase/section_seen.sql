-- "New since you looked" badges on the Modern home screen.
-- One row per person, per project, per section (Calendars, Communications, Equipment):
-- the last time that person opened the section. Each person only sees and changes their own rows.

create table if not exists public.section_seen (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  section text not null,
  seen_at timestamptz not null default now(),
  primary key (project_id, user_id, section)
);

alter table public.section_seen enable row level security;

create policy "See my own seen times" on public.section_seen
  for select using (user_id = auth.uid());
create policy "Add my own seen times" on public.section_seen
  for insert with check (user_id = auth.uid() and public.is_project_member(project_id));
create policy "Change my own seen times" on public.section_seen
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
