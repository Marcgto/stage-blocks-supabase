-- ============================================
-- STAGE BLOCKS - CALENDAR EVENTS
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run
-- One table for every calendar type (rehearsal, production, community).
-- ============================================

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,

  -- What it is
  event_type text not null default 'rehearsal'
    check (event_type in ('rehearsal', 'production', 'community')),
  title text not null,
  description text,
  location text,
  url text,                                   -- link for remote events

  -- When
  start_at timestamptz not null,
  end_at timestamptz not null,
  all_day boolean not null default false,

  -- Repeating events (Google Calendar style)
  recurrence_rule text,                       -- e.g. RRULE:FREQ=WEEKLY;BYDAY=TU (null = single event)
  recurrence_exceptions timestamptz[] not null default '{}',  -- dates removed from the series
  series_id uuid references public.calendar_events(id) on delete cascade,  -- set when one date of a series was edited on its own
  original_start_at timestamptz,              -- which date of the series it replaces

  -- Who
  participant_ids uuid[] not null default '{}',  -- project_members ids
  visibility text not null default 'everyone'
    check (visibility in ('everyone', 'pms', 'participants')),

  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  check (end_at >= start_at)
);

create index if not exists calendar_events_project_idx on public.calendar_events (project_id);

-- Row Level Security: same rule as the other project tables
-- (only the project's owner can read and write its events for now).
alter table public.calendar_events enable row level security;

create policy "Project owners can read calendar events"
on public.calendar_events for select
using (project_id in (select id from public.projects where user_id = auth.uid()));

create policy "Project owners can add calendar events"
on public.calendar_events for insert
with check (project_id in (select id from public.projects where user_id = auth.uid()));

create policy "Project owners can update calendar events"
on public.calendar_events for update
using (project_id in (select id from public.projects where user_id = auth.uid()))
with check (project_id in (select id from public.projects where user_id = auth.uid()));

create policy "Project owners can delete calendar events"
on public.calendar_events for delete
using (project_id in (select id from public.projects where user_id = auth.uid()));
