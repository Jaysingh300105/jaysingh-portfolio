-- Reconstructs the tracker order table and private download bucket.
-- This migration is version control only. Review before applying to any project.

create table if not exists public.tracker_orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_email text not null,
  utr_number text not null unique,
  amount integer not null default 149,
  payment_status text not null default 'pending'
    constraint tracker_orders_payment_status_check
    check (payment_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  download_token_hash text
);

alter table public.tracker_orders enable row level security;

-- The live project currently has no anon/authenticated table grants or RLS policies.
-- Edge Functions access the table server-side using the service role.
revoke all on table public.tracker_orders from anon, authenticated;
grant all on table public.tracker_orders to service_role;

-- The workbook remains a separately uploaded object; this only recreates
-- the private bucket configuration and never uploads workbook contents.
insert into storage.buckets (id, name, public)
values ('Tracker Files', 'Tracker Files', false)
on conflict (id) do update
set name = excluded.name,
    public = false;
