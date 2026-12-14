-- Stop Realtime WAL polling (6.5M+ realtime.list_changes calls) and prune bloated notification history.

-- ---------------------------------------------------------------------------
-- 1. Remove high-volume notification/alert tables from supabase_realtime
-- ---------------------------------------------------------------------------

do $$
begin
  alter publication supabase_realtime drop table public.reply_notifications;
exception
  when undefined_object or sqlstate '42704' or sqlstate '55000' then null;
end $$;

do $$
begin
  alter publication supabase_realtime drop table public.job_alerts;
exception
  when undefined_object or sqlstate '42704' or sqlstate '55000' then null;
end $$;

alter table if exists public.reply_notifications replica identity default;
alter table if exists public.job_alerts replica identity default;

-- ---------------------------------------------------------------------------
-- 2. Partial index matching QuestionNotificationBell's active inbox query
-- ---------------------------------------------------------------------------

create index if not exists reply_notifications_user_active_idx
  on public.reply_notifications (user_id, created_at desc)
  where is_dismissed = false;

-- ---------------------------------------------------------------------------
-- 3. Prune stale notification rows & expose weekly cleanup RPC
-- ---------------------------------------------------------------------------

create or replace function public.purge_stale_notifications(retention_days integer default 30)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  safe_days integer := greatest(coalesce(retention_days, 30), 7);
  deleted_replies integer := 0;
begin
  delete from public.reply_notifications
  where (is_dismissed = true and created_at < timezone('utc', now()) - interval '7 days')
     or (is_read = true and created_at < timezone('utc', now()) - interval '14 days')
     or created_at < timezone('utc', now()) - make_interval(days => safe_days);

  get diagnostics deleted_replies = row_count;
  return deleted_replies;
end;
$$;

revoke all on function public.purge_stale_notifications(integer) from public;
grant execute on function public.purge_stale_notifications(integer) to service_role;

-- Run initial cleanup during migration to reclaim space immediately
select public.purge_stale_notifications(30);
