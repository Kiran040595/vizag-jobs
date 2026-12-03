-- Keep official company career portal jobs ("Direct Company Website") publicly visible
-- for the same 180-day window as direct/admin jobs (until archived or expired),
-- while keeping is_public_direct_job() false so "Posted on VizagJobs" and "Official Company Jobs" tabs stay separate.

CREATE OR REPLACE FUNCTION public.is_public_visible_job(
  p_status text,
  p_expires_at timestamptz,
  p_posted_at timestamptz,
  p_created_by uuid,
  p_apply_mode text,
  p_source_name text,
  p_source_url text,
  p_apply_link text
)
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT
    p_status = 'published'
    AND (p_expires_at IS NULL OR p_expires_at > NOW())
    AND p_posted_at IS NOT NULL
    AND (
      CASE
        WHEN public.is_public_direct_job(p_created_by, p_apply_mode, p_source_name, p_source_url, p_apply_link)
          OR public.is_public_company_career_job(p_source_name)
          THEN p_posted_at >= NOW() - INTERVAL '180 days'
        ELSE p_posted_at >= NOW() - INTERVAL '30 days'
      END
    );
$$;

CREATE OR REPLACE FUNCTION public.query_public_jobs(
  p_tab text DEFAULT 'all',
  p_category text DEFAULT 'all',
  p_job_type text DEFAULT 'all',
  p_freshness text DEFAULT 'all',
  p_source text DEFAULT 'all',
  p_company text DEFAULT '',
  p_search text DEFAULT '',
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 12
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
DECLARE
  v_tab text := lower(trim(coalesce(p_tab, 'all')));
  v_category text := lower(trim(coalesce(p_category, 'all')));
  v_job_type text := lower(trim(regexp_replace(coalesce(p_job_type, 'all'), '[\s_]+', '-', 'g')));
  v_freshness text := lower(trim(coalesce(p_freshness, 'all')));
  v_source text := lower(trim(coalesce(p_source, 'all')));
  v_company text := lower(trim(regexp_replace(coalesce(p_company, ''), '\s+', ' ', 'g')));
  v_raw_search text := trim(coalesce(p_search, ''));
  v_clean_search text;
  v_search_tokens text[];
  v_source_list text[];
  v_min_freshness timestamptz := NULL;
  v_cutoff_30d timestamptz := NOW() - INTERVAL '30 days';
  v_cutoff_180d timestamptz := NOW() - INTERVAL '180 days';
  v_now timestamptz := NOW();
  v_page_size integer := greatest(1, least(coalesce(p_page_size, 12), 100));
  v_page integer := greatest(1, coalesce(p_page, 1));
  v_total integer := 0;
  v_total_pages integer := 1;
  v_items jsonb := '[]'::jsonb;
BEGIN
  IF v_freshness = '24h' THEN
    v_min_freshness := v_now - INTERVAL '24 hours';
  ELSIF v_freshness = '7d' THEN
    v_min_freshness := v_now - INTERVAL '7 days';
  ELSIF v_freshness = '30d' THEN
    v_min_freshness := v_cutoff_30d;
  END IF;

  IF v_raw_search <> '' THEN
    v_clean_search := trim(regexp_replace(
      regexp_replace(lower(v_raw_search), '\m(pvt\.?\s*ltd\.?|private\s+limited|limited|ltd\.?|llp|inc\.?|corp\.?|corporation)\M', '', 'gi'),
      '[,.\-–—\s]+$', '', 'g'
    ));
    IF v_clean_search = '' THEN
      v_clean_search := lower(v_raw_search);
    END IF;
    v_search_tokens := regexp_split_to_array(trim(v_clean_search), '\s+');
  END IF;

  IF v_source <> '' AND v_source <> 'all' THEN
    v_source_list := string_to_array(v_source, ',');
  END IF;

  WITH base_ids AS MATERIALIZED (
    SELECT
      j.id,
      j.is_featured,
      j.posted_at,
      j.created_at
    FROM public.jobs j
    WHERE
      j.status = 'published'
      AND j.posted_at >= v_cutoff_180d
      AND (j.expires_at IS NULL OR j.expires_at > v_now)
      AND (
        j.posted_at >= v_cutoff_30d
        OR public.is_public_direct_job(j.created_by, j.apply_mode, j.source_name, j.source_url, j.apply_link)
        OR public.is_public_company_career_job(j.source_name)
      )
      AND (
        v_tab = 'all'
        OR (v_tab = 'direct' AND public.is_public_direct_job(j.created_by, j.apply_mode, j.source_name, j.source_url, j.apply_link))
        OR (v_tab = 'company' AND public.is_public_company_career_job(j.source_name))
      )
      AND (
        v_company = ''
        OR lower(trim(regexp_replace(coalesce(j.company, ''), '\s+', ' ', 'g'))) = v_company
      )
      AND (
        v_min_freshness IS NULL
        OR j.posted_at >= v_min_freshness
      )
      AND (
        v_job_type = 'all' OR v_job_type = ''
        OR (
          CASE
            WHEN v_job_type = 'internship' THEN lower(regexp_replace(coalesce(j.job_type, ''), '[\s_]+', '-', 'g')) LIKE 'intern%'
            WHEN v_job_type = 'full-time' THEN lower(regexp_replace(coalesce(j.job_type, ''), '[\s_]+', '-', 'g')) IN ('full-time', 'fulltime', 'full time')
            WHEN v_job_type = 'part-time' THEN lower(regexp_replace(coalesce(j.job_type, ''), '[\s_]+', '-', 'g')) IN ('part-time', 'parttime', 'part time')
            ELSE lower(regexp_replace(coalesce(j.job_type, ''), '[\s_]+', '-', 'g')) = v_job_type
          END
        )
      )
      AND (
        v_source_list IS NULL
        OR EXISTS (
          SELECT 1
          FROM unnest(v_source_list) s
          WHERE
            (s = 'employer' AND j.created_by IS NOT NULL)
            OR (s = 'naukri' AND j.created_by IS NULL AND lower(concat_ws(' ', j.source_name, j.source_url, j.apply_link)) LIKE '%naukri%')
            OR (s = 'indeed' AND j.created_by IS NULL AND lower(concat_ws(' ', j.source_name, j.source_url, j.apply_link)) LIKE '%indeed%')
            OR (s = 'linkedin' AND j.created_by IS NULL AND lower(concat_ws(' ', j.source_name, j.source_url, j.apply_link)) LIKE '%linkedin%')
            OR (s = 'linkedin_jobs' AND j.created_by IS NULL AND lower(concat_ws(' ', j.source_name, j.source_url, j.apply_link)) LIKE '%linkedin%' AND (lower(coalesce(j.source_url,'')) LIKE '%linkedin.com/jobs/%' OR lower(coalesce(j.apply_link,'')) LIKE '%linkedin.com/jobs/%' OR lower(coalesce(j.source_url,'')) LIKE '%/jobs/view%' OR lower(coalesce(j.apply_link,'')) LIKE '%/jobs/view%'))
            OR (s = 'linkedin_posts' AND j.created_by IS NULL AND lower(concat_ws(' ', j.source_name, j.source_url, j.apply_link)) LIKE '%linkedin%' AND NOT (lower(coalesce(j.source_url,'')) LIKE '%linkedin.com/jobs/%' OR lower(coalesce(j.apply_link,'')) LIKE '%linkedin.com/jobs/%' OR lower(coalesce(j.source_url,'')) LIKE '%/jobs/view%' OR lower(coalesce(j.apply_link,'')) LIKE '%/jobs/view%'))
            OR (s = 'admin' AND j.created_by IS NULL AND NOT public.is_public_external_aggregator_job(j.source_name, j.source_url, j.apply_link))
        )
      )
      AND (
        v_category IN ('', 'all')
        OR public.matches_public_job_category(
          v_category,
          j.category,
          j.job_type,
          j.title,
          j.skills,
          j.short_description,
          NULL,
          j.experience,
          j.is_fresher
        )
      )
      AND (
        v_search_tokens IS NULL
        OR (
          SELECT bool_and(
            lower(concat_ws(' ', j.title, j.company, array_to_string(j.skills, ' '), j.short_description, j.category, j.location, j.experience))
            LIKE '%' || tok || '%'
          )
          FROM unnest(v_search_tokens) tok
          WHERE tok <> ''
        )
      )
  ),
  counted AS (
    SELECT count(*)::integer AS cnt FROM base_ids
  ),
  paged_ids AS (
    SELECT id, is_featured, posted_at, created_at
    FROM base_ids
    ORDER BY is_featured DESC NULLS LAST, posted_at DESC NULLS LAST, created_at DESC NULLS LAST
    LIMIT v_page_size
    OFFSET GREATEST(0, (LEAST(v_page, GREATEST(1, CEIL((SELECT cnt FROM counted)::numeric / v_page_size)::integer)) - 1) * v_page_size)
  ),
  paged AS (
    SELECT
      j.is_quick_job, j.id, j.accepted_degrees, j.accepted_branches, j.required_education_status,
      j.required_experience, j.required_skills, j.preferred_skills, j.required_candidate_locations,
      j.accepts_relocation, j.requirements_verified, j.slug, j.title, j.company, j.location, j.category,
      j.role, j.job_type, j.work_mode, j.experience, j.is_fresher, j.is_featured, j.is_instagram,
      j.group_link, j.salary, j.short_description, j.skills, j.company_logo_url, j.source_name,
      j.source_url, j.created_by, j.apply_mode, j.application_count, j.apply_click_count,
      j.posted_at, j.expires_at, j.status
    FROM paged_ids p
    JOIN public.jobs j ON j.id = p.id
    ORDER BY p.is_featured DESC NULLS LAST, p.posted_at DESC NULLS LAST, p.created_at DESC NULLS LAST
  )
  SELECT
    c.cnt,
    GREATEST(1, CEIL(c.cnt::numeric / v_page_size)::integer),
    LEAST(v_page, GREATEST(1, CEIL(c.cnt::numeric / v_page_size)::integer)),
    coalesce((SELECT jsonb_agg(to_jsonb(paged)) FROM paged), '[]'::jsonb)
  INTO v_total, v_total_pages, v_page, v_items
  FROM counted c;

  RETURN jsonb_build_object(
    'total', v_total,
    'page', v_page,
    'pageSize', v_page_size,
    'totalPages', v_total_pages,
    'items', v_items
  );
END;
$$;

