-- ============================================
-- STAGE BLOCKS - STARRED RESOURCES (shown on the Dashboard)
-- Apply once, after resources.sql. Adds one yes/no column; every existing link starts as "not starred".
-- Project managers already may edit resources, so no new rules are needed.
-- ============================================

alter table public.resources
  add column if not exists starred boolean not null default false;
