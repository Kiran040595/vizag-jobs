-- Protect admin-posted and employer-posted jobs from bulk 90-day old-job deletion.
-- Bulk cleanup now targets only externally fetched jobs (Naukri, LinkedIn, Indeed).

create or replace function public.matches_admin_job_scope(
  p_scope text,
  p_created_by uuid,
  p_source_name text
)
returns boolean
language sql
immutable
set search_path = public
as $$
  select case lower(trim(coalesce(p_scope, 'all')))
    when 'all' then true
    when 'platform' then p_created_by is null
    when 'employer' then p_created_by is not null
    when 'admin' then (
      p_created_by is null
      and (
        coalesce(p_source_name, '') = ''
        or (
          coalesce(p_source_name, '') not ilike '%naukri%'
          and coalesce(p_source_name, '') not ilike '%linkedin%'
          and coalesce(p_source_name, '') not ilike '%indeed.com%'
        )
      )
    )
    when 'external' then (
      p_created_by is null
      and (
        coalesce(p_source_name, '') ilike '%naukri%'
        or coalesce(p_source_name, '') ilike '%linkedin%'
        or coalesce(p_source_name, '') ilike '%indeed.com%'
      )
    )
    else false
  end;
$$;

create or replace function public.preview_old_jobs_delete(
  older_than_days integer default 90,
  p_scope text default 'external'
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_days integer := coalesce(older_than_days, 90);
  v_scope text := lower(trim(coalesce(p_scope, 'external')));
  v_cutoff timestamptz;
  v_total_count integer := 0;
  v_admin_count integer := 0;
  v_employer_count integer := 0;
  v_external_count integer := 0;
  v_published_count integer := 0;
  v_archived_count integer := 0;
  v_draft_pending_count integer := 0;
  v_applications_count integer := 0;
  v_questions_count integer := 0;
begin
  if (select auth.uid()) is null or not public.is_admin((select auth.uid())) then
    raise exception 'Admin access required';
  end if;

  if v_days < 1 then
    raise exception 'older_than_days must be at least 1';
  end if;

  if v_scope in ('admin', 'employer', 'platform') then
    raise exception 'Admin-posted and employer-posted jobs are protected from bulk deletion.';
  end if;

  if v_scope not in ('external', 'all') then
    raise exception 'Invalid job cleanup scope: %', v_scope;
  end if;

  v_cutoff := timezone('utc', now()) - make_interval(days => v_days);

  select
    count(*) filter (
      where public.matches_admin_job_scope('external', j.created_by, j.source_name)
    )::integer,
    count(*) filter (
      where public.matches_admin_job_scope('admin', j.created_by, j.source_name)
    )::integer,
    count(*) filter (
      where public.matches_admin_job_scope('employer', j.created_by, j.source_name)
    )::integer,
    count(*) filter (
      where public.matches_admin_job_scope('external', j.created_by, j.source_name)
    )::integer,
    count(*) filter (
      where public.matches_admin_job_scope('external', j.created_by, j.source_name)
        and j.status = 'published'
    )::integer,
    count(*) filter (
      where public.matches_admin_job_scope('external', j.created_by, j.source_name)
        and j.status = 'archived'
    )::integer,
    count(*) filter (
      where public.matches_admin_job_scope('external', j.created_by, j.source_name)
        and j.status in ('draft', 'pending')
    )::integer
  into
    v_total_count,
    v_admin_count,
    v_employer_count,
    v_external_count,
    v_published_count,
    v_archived_count,
    v_draft_pending_count
  from public.jobs j
  where coalesce(j.posted_at, j.created_at) < v_cutoff;

  select count(*)::integer
  into v_applications_count
  from public.job_applications ja
  join public.jobs j on j.id = ja.job_id
  where coalesce(j.posted_at, j.created_at) < v_cutoff
    and public.matches_admin_job_scope('external', j.created_by, j.source_name);

  select count(*)::integer
  into v_questions_count
  from public.job_questions jq
  join public.jobs j on j.id = jq.job_id
  where coalesce(j.posted_at, j.created_at) < v_cutoff
    and public.matches_admin_job_scope('external', j.created_by, j.source_name);

  return jsonb_build_object(
    'older_than_days', v_days,
    'scope', 'external',
    'cutoff_at', v_cutoff,
    'total_count', v_total_count,
    'admin_count', v_admin_count,
    'employer_count', v_employer_count,
    'protected_count', v_admin_count + v_employer_count,
    'external_count', v_external_count,
    'published_count', v_published_count,
    'archived_count', v_archived_count,
    'draft_pending_count', v_draft_pending_count,
    'applications_count', v_applications_count,
    'questions_count', v_questions_count
  );
end;
$$;

create or replace function public.delete_old_jobs(
  older_than_days integer default 90,
  p_scope text default 'external'
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_days integer := coalesce(older_than_days, 90);
  v_scope text := lower(trim(coalesce(p_scope, 'external')));
  v_cutoff timestamptz;
  v_deleted_count integer := 0;
begin
  if (select auth.uid()) is null or not public.is_admin((select auth.uid())) then
    raise exception 'Admin access required';
  end if;

  if v_days < 1 then
    raise exception 'older_than_days must be at least 1';
  end if;

  if v_scope in ('admin', 'employer', 'platform') then
    raise exception 'Admin-posted and employer-posted jobs are protected from bulk deletion.';
  end if;

  if v_scope not in ('external', 'all') then
    raise exception 'Invalid job cleanup scope: %', v_scope;
  end if;

  v_cutoff := timezone('utc', now()) - make_interval(days => v_days);

  with deleted as (
    delete from public.jobs j
    where coalesce(j.posted_at, j.created_at) < v_cutoff
      and public.matches_admin_job_scope('external', j.created_by, j.source_name)
    returning j.id
  )
  select count(*)::integer
  into v_deleted_count
  from deleted;

  return jsonb_build_object(
    'deleted_count', v_deleted_count,
    'older_than_days', v_days,
    'scope', 'external',
    'cutoff_at', v_cutoff
  );
end;
$$;

revoke all on function public.preview_old_jobs_delete(integer, text) from public;
grant execute on function public.preview_old_jobs_delete(integer, text) to authenticated;

revoke all on function public.delete_old_jobs(integer, text) from public;
grant execute on function public.delete_old_jobs(integer, text) to authenticated;
