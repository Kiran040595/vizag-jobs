BEGIN;

UPDATE public.companies
SET website = 'https://shvintech.com',
    careers_url = 'https://shvintech.com/careers/',
    category = 'IT & Software'
WHERE id = '54242be9-8056-43ce-8bbc-5ec2b42bc2df'
  AND lower(btrim(name)) = 'shvintech india';

UPDATE public.companies
SET is_directory_approved = true,
    is_active_for_scrape = true
WHERE id = '54242be9-8056-43ce-8bbc-5ec2b42bc2df'
  AND lower(btrim(name)) = 'shvintech india'
  AND careers_url = 'https://shvintech.com/careers/';

COMMIT;
