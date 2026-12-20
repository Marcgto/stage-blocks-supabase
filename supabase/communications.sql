-- ============================================
-- STAGE BLOCKS - COMMUNICATIONS FROM PM
-- Apply once (Supabase connector, or Dashboard > SQL Editor > New query > paste > Run)
--
-- 1. Three small helper checks: "is this person the project's owner / a manager / a member?"
--    Members are matched by login email against project_members (Cast & Crew list).
-- 2. The communications table, with rules so that:
--      - project owners and project managers can read, add, edit, archive and delete
--      - everyone else in the project can only read ACTIVE messages meant for them
-- 3. A private storage folder for attached pictures and files.
-- ============================================

-- ---------- 1. Helper checks ----------

create or replace function public.is_project_owner(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from projects where id = pid and user_id = auth.uid());
$$;

-- The project_members row of the logged-in person (null if they are not in the project)
create or replace function public.my_member_id(pid uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select id from project_members
  where project_id = pid
    and (user_id = auth.uid() or lower(email) = lower(auth.jwt() ->> 'email'))
  limit 1;
$$;

create or replace function public.is_project_member(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_project_owner(pid) or public.my_member_id(pid) is not null;
$$;

create or replace function public.is_project_manager(pid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_project_owner(pid) or exists (
    select 1 from project_members
    where project_id = pid
      and (user_id = auth.uid() or lower(email) = lower(auth.jwt() ->> 'email'))
      and 'project_manager' = any(tags)
  );
$$;

-- ---------- 2. Communications table ----------

create table if not exists public.communications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,

  title text not null,
  body text,
  attachments jsonb not null default '[]',     -- [{ path, name, size, type }]

  -- Who it is for. to_everyone also covers people who join the project later.
  to_everyone boolean not null default true,
  recipient_ids uuid[] not null default '{}',  -- project_members ids (when to_everyone is false)

  -- When it appears. A date in the future = "standby" until that moment.
  publish_at timestamptz not null default now(),
  archived_at timestamptz,                     -- set = archived (can be restored by clearing it)

  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists communications_project_idx on public.communications (project_id, publish_at desc);

alter table public.communications enable row level security;

-- Managers see everything. Everyone else sees only active messages meant for them.
create policy "Read communications"
on public.communications for select
using (
  public.is_project_manager(project_id)
  or (
    public.is_project_member(project_id)
    and archived_at is null
    and publish_at <= now()
    and (to_everyone or public.my_member_id(project_id) = any (recipient_ids))
  )
);

create policy "Managers add communications"
on public.communications for insert
with check (public.is_project_manager(project_id));

create policy "Managers edit communications"
on public.communications for update
using (public.is_project_manager(project_id))
with check (public.is_project_manager(project_id));

create policy "Managers delete communications"
on public.communications for delete
using (public.is_project_manager(project_id));

-- ---------- 3. Private folder for attachments ----------
-- Files are stored as <project id>/<random id>/<file name>. Private: opened through short-lived links.
-- Limits: 10 MB per file; pictures, PDF, Word, Excel, PowerPoint and plain text.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'communication-files', 'communication-files', false, 10485760,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic',
    'application/pdf', 'text/plain',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do nothing;

create policy "Project members read communication files"
on storage.objects for select
using (bucket_id = 'communication-files' and public.is_project_member(((storage.foldername(name))[1])::uuid));

create policy "Managers upload communication files"
on storage.objects for insert
with check (bucket_id = 'communication-files' and public.is_project_manager(((storage.foldername(name))[1])::uuid));

create policy "Managers update communication files"
on storage.objects for update
using (bucket_id = 'communication-files' and public.is_project_manager(((storage.foldername(name))[1])::uuid));

create policy "Managers delete communication files"
on storage.objects for delete
using (bucket_id = 'communication-files' and public.is_project_manager(((storage.foldername(name))[1])::uuid));
