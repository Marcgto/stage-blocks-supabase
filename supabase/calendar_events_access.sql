-- ============================================
-- STAGE BLOCKS - CALENDAR ACCESS FIX
-- Run AFTER communications.sql (it uses the helper checks created there).
--
-- Before: only the project's owner could read or change calendar events, so real
-- cast and crew logins saw an empty calendar.
-- After:  owners and project managers can read and change everything.
--         Other project members can only READ: events for everyone, or events
--         where they are one of the selected participants. PM-only events stay hidden.
-- ============================================

drop policy if exists "Project owners can read calendar events" on public.calendar_events;
drop policy if exists "Project owners can add calendar events" on public.calendar_events;
drop policy if exists "Project owners can update calendar events" on public.calendar_events;
drop policy if exists "Project owners can delete calendar events" on public.calendar_events;

create policy "Read calendar events"
on public.calendar_events for select
using (
  public.is_project_manager(project_id)
  or (
    public.is_project_member(project_id)
    and (
      visibility = 'everyone'
      or (visibility = 'participants' and public.my_member_id(project_id) = any (participant_ids))
    )
  )
);

create policy "Managers add calendar events"
on public.calendar_events for insert
with check (public.is_project_manager(project_id));

create policy "Managers edit calendar events"
on public.calendar_events for update
using (public.is_project_manager(project_id))
with check (public.is_project_manager(project_id));

create policy "Managers delete calendar events"
on public.calendar_events for delete
using (public.is_project_manager(project_id));
