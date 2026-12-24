-- Stage Directions notes: personal notes and character notes.
--   personal   : only the person who wrote it sees it (not even project managers).
--   characters : written by a project manager for one or more characters; seen by the
--                actors assigned to those characters, and by all project managers.
-- Run in the Supabase SQL editor (or through the connector once approved).

-- 1. The 11 test notes are removed (Marc confirmed they are only tests).
delete from stage_directions_annotations;

-- 2. New columns
alter table stage_directions_annotations
  add column if not exists visibility text not null default 'personal'
    check (visibility in ('personal', 'characters')),
  add column if not exists character_ids uuid[] not null default '{}';

-- who wrote it: filled in automatically from the login
alter table stage_directions_annotations alter column created_by set default auth.uid();

-- 3. Replace the old rules (which only let the project owner in) with the new ones
drop policy if exists "Members can view stage direction notes" on stage_directions_annotations;
drop policy if exists "Users can create annotations for their projects" on stage_directions_annotations;
drop policy if exists "Users can delete annotations in their projects" on stage_directions_annotations;
drop policy if exists "Users can update annotations in their projects" on stage_directions_annotations;
drop policy if exists "Users can view annotations for their projects" on stage_directions_annotations;

alter table stage_directions_annotations enable row level security;

-- Is the logged-in person assigned to one of these characters?
-- (characters.assigned_actors looks like [{"id": <member id>, "name": ..., "cast_color": ...}])
create or replace function public.plays_any_character(pid uuid, ids uuid[])
returns boolean
language sql stable security definer set search_path to 'public'
as $$
  select exists (
    select 1 from characters c
    where c.project_id = pid
      and c.id = any(ids)
      and c.assigned_actors @> jsonb_build_array(jsonb_build_object('id', public.my_member_id(pid)::text))
  );
$$;

-- See: your own notes; character notes if you are a project manager or play one of those characters
create policy "See own notes and notes for my characters" on stage_directions_annotations
  for select using (
    created_by = auth.uid()
    or (visibility = 'characters' and (public.is_project_manager(project_id) or public.plays_any_character(project_id, character_ids)))
  );

-- Write: any member writes personal notes; only project managers write character notes
create policy "Members add notes" on stage_directions_annotations
  for insert with check (
    public.is_project_member(project_id)
    and created_by = auth.uid()
    and (visibility = 'personal' or public.is_project_manager(project_id))
  );

-- Change or delete: your own notes; project managers can also change/delete character notes
create policy "Change own notes" on stage_directions_annotations
  for update using (
    created_by = auth.uid()
    or (visibility = 'characters' and public.is_project_manager(project_id))
  ) with check (
    public.is_project_member(project_id)
    and (visibility = 'personal' and created_by = auth.uid() or public.is_project_manager(project_id))
  );

create policy "Delete own notes" on stage_directions_annotations
  for delete using (
    created_by = auth.uid()
    or (visibility = 'characters' and public.is_project_manager(project_id))
  );
