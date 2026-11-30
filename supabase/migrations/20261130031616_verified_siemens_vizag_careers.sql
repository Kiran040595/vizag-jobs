BEGIN;

UPDATE public.companies
SET website = 'https://www.siemens.com',
    careers_url = 'https://jobs.siemens.com/en_US/externaljobs/SearchJobs/Visakhapatnam?listFilterMode=1'
WHERE id = '377a6639-aee6-4a38-95f0-a96fd23e06d1'
  AND lower(btrim(name)) = 'siemens';

UPDATE public.companies
SET is_directory_approved = true,
    is_active_for_scrape = true
WHERE id = '377a6639-aee6-4a38-95f0-a96fd23e06d1'
  AND lower(btrim(name)) = 'siemens'
  AND careers_url = 'https://jobs.siemens.com/en_US/externaljobs/SearchJobs/Visakhapatnam?listFilterMode=1';

COMMIT;
