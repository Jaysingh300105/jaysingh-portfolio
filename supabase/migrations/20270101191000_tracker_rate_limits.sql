-- Server-side rate limiting for public tracker endpoints.
-- Only Edge Functions using service_role can invoke the rate-limit RPC.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.tracker_rate_limits (
  bucket_key text primary key,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0)
);

revoke all on table private.tracker_rate_limits from public, anon, authenticated, service_role;

create or replace function public.consume_tracker_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_count integer;
  v_now timestamptz := clock_timestamp();
begin
  if p_bucket_key is null
     or length(p_bucket_key) <> 64
     or p_bucket_key !~ '^[0-9a-f]{64}$'
     or p_limit < 1
     or p_limit > 100
     or p_window_seconds < 1
     or p_window_seconds > 86400 then
    raise exception 'Invalid rate-limit arguments';
  end if;

  insert into private.tracker_rate_limits (
    bucket_key,
    window_started_at,
    request_count
  )
  values (p_bucket_key, v_now, 1)
  on conflict (bucket_key) do update
  set
    window_started_at = case
      when private.tracker_rate_limits.window_started_at
        <= v_now - (p_window_seconds * interval '1 second')
      then v_now
      else private.tracker_rate_limits.window_started_at
    end,
    request_count = case
      when private.tracker_rate_limits.window_started_at
        <= v_now - (p_window_seconds * interval '1 second')
      then 1
      else private.tracker_rate_limits.request_count + 1
    end
  returning request_count into v_count;

  -- Opportunistic cleanup prevents abandoned rate-limit keys accumulating forever.
  if v_count = 1 and random() < 0.02 then
    delete from private.tracker_rate_limits
    where window_started_at < v_now - interval '2 days';
  end if;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_tracker_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_tracker_rate_limit(text, integer, integer)
  to service_role;
