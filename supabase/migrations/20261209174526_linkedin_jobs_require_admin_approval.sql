-- Stop exposing unreviewed LinkedIn jobs & posts on the public website.
-- Move currently live (<= 30 days) unreviewed LinkedIn listings to 'pending' so only
-- Admin can review and approve them; archive older (> 30 days) LinkedIn listings.
UPDATE public.jobs
SET
  status = CASE
    WHEN posted_at >= NOW() - INTERVAL '30 days' THEN 'pending'
    ELSE 'archived'
  END,
  updated_at = NOW()
WHERE status = 'published'
  AND created_by IS NULL
  AND reviewed_by IS NULL
  AND lower(concat_ws(' ', source_name, source_url, apply_link)) LIKE '%linkedin%';
