BEGIN;

UPDATE public.companies
SET website = 'https://www.swiggy.com',
    careers_url = 'https://careers.smartrecruiters.com/SWIGGY?search=Visakhapatnam',
    category = 'Hospitality & Retail'
WHERE id = '19158b48-ed7e-46f2-a4cd-58cf4944dde6'
  AND lower(btrim(name)) = 'swiggy';

UPDATE public.companies
SET is_directory_approved = true,
    is_active_for_scrape = true
WHERE id = '19158b48-ed7e-46f2-a4cd-58cf4944dde6'
  AND lower(btrim(name)) = 'swiggy'
  AND careers_url = 'https://careers.smartrecruiters.com/SWIGGY?search=Visakhapatnam';

COMMIT;
