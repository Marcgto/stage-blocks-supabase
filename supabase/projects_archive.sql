-- Project archiving. Empty = active. A future date = countdown running.
-- A past date = archived. Nothing is moved or deleted; emptying the field restores.
alter table public.projects add column if not exists archive_at timestamptz;
