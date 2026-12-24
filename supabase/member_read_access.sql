-- ============================================
-- STAGE BLOCKS - LET REAL CAST AND CREW OPEN THEIR PROJECT
-- Apply once, after communications.sql (it creates is_project_member).
--
-- Until now only the person who created a project could even read it, so a real cast or
-- crew login saw nothing. These rules let anyone listed in the project's Cast & Crew
-- (matched by their login email) READ the project and its main content.
--
-- READ ONLY. Nobody gains the right to change, add or delete anything here: the existing
-- owner-only rules for adding, editing and deleting stay exactly as they are.
-- Nothing existing is changed or deleted.
-- ============================================

create policy "Members can view their projects" on public.projects
  for select using (public.is_project_member(id));

create policy "Members can view the members of their projects" on public.project_members
  for select using (public.is_project_member(project_id));

create policy "Members can view characters" on public.characters
  for select using (public.is_project_member(project_id));

create policy "Members can view scenes" on public.scenes
  for select using (public.is_project_member(project_id));

create policy "Members can view stage direction notes" on public.stage_directions_annotations
  for select using (public.is_project_member(project_id));
