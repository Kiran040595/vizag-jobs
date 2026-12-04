BEGIN;

UPDATE public.companies
SET website = 'https://www.hippoclouds.com',
    careers_url = 'https://www.hippoclouds.com/careers',
    category = 'IT & Software'
WHERE id = '9d25b1d5-a347-46ec-beb7-6f0942261c06'
  AND lower(btrim(name)) = 'hippo cloud technologies';

UPDATE public.companies
SET is_directory_approved = true,
    is_active_for_scrape = true
WHERE id = '9d25b1d5-a347-46ec-beb7-6f0942261c06'
  AND lower(btrim(name)) = 'hippo cloud technologies'
  AND careers_url = 'https://www.hippoclouds.com/careers';

COMMIT;
