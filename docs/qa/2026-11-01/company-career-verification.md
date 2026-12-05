# Official company career URL verification — 2026-11-01

These checks verify public search results and actual posting data. They do not
prove the authenticated browser fetch → SEO → publish journey.

| Company | Verified public URL | Live direct-fetch evidence |
| --- | --- | --- |
| Brandix | https://careers.brandix.com/search/?q=&locationsearch=Visakhapatnam | 12 result rows; every location Visakhapatnam; all 12 detail pages fetched, descriptions 3,992–5,872 characters |
| GMR Group | https://careers.gmrgroup.in/search/?q=&locationsearch=Visakhapatnam | 1 result, Manager Design; Visakhapatnam; official posting 1448905733 fetched with description |
| WNS | https://careers.smartrecruiters.com/WNSGlobalServices144?search=Visakhapatnam | 3 visible results; public employer posting API verifies company identifier and city for each; descriptions 1,329–2,277 characters |
| Fluentgrid | https://fluentgrid.com/careers/?job__location_spec=visakhapatnam | Location option Visakhapatnam selected; 8 linked postings, each JobPosting schema includes Visakhapatnam; 3 also list Vijayawada |
| Asian Paints | https://careers.asianpaints.com/search/?q=&locationsearch=Visakhapatnam | 5 result rows, every location Visakhapatnam; all 5 detail pages fetched with descriptions |
| IDFC FIRST Bank (private) | https://careers.idfcfirst.bank.in/in/en/search-results?keywords=Visakhapatnam | Embedded response totalHits=2; both cities Visakhapatnam, but detail expiry dates are past. Native extractor rejects both, active count 0; directory approval removed |
| JLL | https://jll.wd1.myworkdayjobs.com/JLLCareers?locations=38ccc50fa540014356996861e2cc9f0e | Workday's City facet identifies Visakhapatnam, AP. Filtered API returns 2 jobs. Shared Workday extractor fetched both descriptions and direct application links |
| Marriott | https://careers.marriott.com/jobs?filter%5Bcity%5D%5B0%5D=Visakhapatnam | Search shows 5 jobs. All five posting schemas identify Visakhapatnam; descriptions and direct job URLs extracted successfully |
| Accor | https://careers.accor.com/global/en/jobs?options=992&page=1 | Official option 992 is labelled Visakhapatnam. The filtered page returns 8 jobs; every posting schema identifies Novotel Visakhapatnam Varun Beach and supplies a direct application URL |
| Amazon | https://www.amazon.jobs/en/search?city=Visakhapatnam&country=IND&county=Visakhapatnam&latitude=17.7199&loc_query=Visakhapatnam%2C+Andhra+Pradesh%2C+India&longitude=83.26281&radius=24km&region=Andhra+Pradesh | Official city/radius search returns 5 current postings. Native JSON extraction keeps a posting only when its full location array explicitly includes Visakhapatnam, including multi-location virtual roles |
| Vodafone Idea Limited | https://careers.vodafoneidea.com/search/?q=&locationsearch=Visakhapatnam | Official SuccessFactors location search currently returns 1 active row explicitly in Visakhapatnam, with an individual official job page and full description |
| H&M | https://careers.smartrecruiters.com/HMGroup?search=Vishakhapatnam | Official SmartRecruiters API currently returns 2 active H&M Group postings explicitly in Vishakhapatnam. Native extraction validates the HMGroup employer identifier and posting city before retaining descriptions/direct links |
| Celestinfo Software Solutions | https://www.celestinfo.com/careers.html | Company-owned page exposes individual current applications; native extraction follows each company-owned detail page, validates Celestinfo JobPosting employer schema, and keeps only roles whose posting location explicitly includes Visakhapatnam |
| XTGlobal | https://xtglobal.zohorecruit.in/jobs/Careers | Official Zoho Recruit portal embeds 61 current roles explicitly mentioning Visakhapatnam/Vizag across hybrid and direct office postings; native extractor parses structured records and direct application links |
| Sails Software | https://careers.sailssoftware.com/sailssoftware/ | Official Zwayam recruitment portal and API; native extraction validates active application status, extracts verified Visakhapatnam role (Junior AI Software Engineer) with full description, salary range, and direct application link while rejecting closed positions |
| Miracle Software Systems | https://careers.miraclesoft.com/open-positions/ | On 2026-11-25, direct server fetch returned 3 current cards dated 2026-11-23. Individual job pages returned HTTP 200 with JSON-LD details, IDs MSSJ3088–MSSJ3090, Miracle Heights location, and 1,683–2,047 character descriptions; the official Vizag careers page identifies Miracle Heights as its Vizag APAC headquarters. The native extractor rejects roles for Miracle City in Vizianagaram. |
| Innocito | https://innocito.com/careers | Employer-owned page contains server-rendered structured records for 3 current Vizag roles, including stable job numbers, experience, required skills and full descriptions. Native extraction rejects the 4 Hyderabad records and retains the official shared email/application page |
| Paytm | https://jobs.lever.co/paytm?by=location&location=Vizag%2C+Andhra+Pradesh | Official Paytm Lever board filtered to Vizag. Native Lever API extraction currently returns 1 Paytm role with exact Vizag location, a 3,101-character description and an individual employer application page; separate Paytm Payments Services listings are not merged into this company record |
| Radisson Hotel Group | https://careers.smartrecruiters.com/RHG?search=Visakhapatnam | Official Radisson Hotel Group SmartRecruiters search. Native API extraction validates the RHG employer identifier and exact Visakhapatnam city; live verification returned 1 role with a 4,831-character cleaned description and direct application page |
| Wipro | https://careers.wipro.com/search/?q=&locationsearch=Visakhapatnam | Official SuccessFactors search API returned 2 active records with exact Visakhapatnam city and India country fields. Native extraction validates current end dates, canonical IDs/detail paths, and scoped employer descriptions |
| Concentrix | https://jobs.concentrix.com/job-search/?country=India&city=Visakhapatnam | Employer-owned search embeds current Workday recruitment data. Native extraction validates exact city/country, open status, Concentrix legal employer, listing/application flags, requisition ID and direct Workday application URL; live verification returned 1 Vizag role with a 2,039-character cleaned description |
| Cushman & Wakefield | https://cw.wd1.myworkdayjobs.com/External?q=Vizag | Official Workday external search filtered to Vizag. Native Workday CXS API extraction validates active open status, requisition ID, and direct application links; live verification returned 5 Vizag roles (including data center, industrial, and retail leasing projects) with 2,467?4,162-character cleaned descriptions |
| Credit Saison India | https://saison.wd102.myworkdayjobs.com/Credit_Saison_India?q=Visakhapatnam | Official Workday search filtered to Visakhapatnam. Native Workday CXS API extraction validates active open status, requisition IDs, and multi-location field presence; live verification returned 3 active Visakhapatnam roles across credit, sales, and relationship management with 1,931?3,633-character cleaned descriptions and direct application links |
| Growww Tech | https://growwwtech.com/careers | Employer-owned careers page lists three in-office Visakhapatnam roles. Live server fetch on 2026-11-03 returned HTTP 200 and three JobPosting records with local jobLocation, validThrough 2027-03-21, 3,326–4,163-character cleaned descriptions, and direct role URLs. |
| DMart - Avenue Supermarts Ltd | https://careers.dmartindia.com/ASL/search/?q=&locationsearch=Visakhapatnam | Official Avenue Supermarts SuccessFactors search filtered to Visakhapatnam. Live server extraction on 2026-11-03 returned 4 active exact-city roles with employer and application deadline validated on individual pages, 442–1,363-character descriptions and direct job links. |
| Dr. Reddy's Laboratories | https://careers.smartrecruiters.com/DrReddysLaboratoriesLimited?search=Visakhapatnam | Official SmartRecruiters employer board and public API. On 2026-11-03, direct server fetch returned HTTP 200 and 19 exact-city India postings, including 11 posted that day. Native extraction retained 16 with employer identity, full descriptions (minimum 3,348 characters), and direct application links; three postings had empty description sections and were rejected. |
| MEDFAR | https://careers.smartrecruiters.com/Medfar?search=Visakhapatnam | Employer's careers page links to this SmartRecruiters board. Direct server fetch on 2026-11-03 returned HTTP 200 and two exact-city India postings from 2026-10-27. Both detail API records identify Medfar, carry cleaned descriptions (2,351–4,295 characters), and provide direct application links. One role is marked remote by the employer. |
| Varex Imaging Manufacturing India Pvt. Ltd. | https://vareximaging.wd103.myworkdayjobs.com/External_Career_Site?locations=6dd16ee3ba301001dd775f79921c0000 | Varex's official Vizag location page links to its Workday board. On 2026-11-04, the public Workday city facet API returned HTTP 200 and four Visakhapatnam postings. All four detail records were open, in India, had requisition IDs and direct application URLs, and supplied cleaned descriptions of at least 1,870 characters. |
| Rotork | https://careers.smartrecruiters.com/Rotork1?search=Visakhapatnam | Rotork's official opportunities page uses SmartRecruiters. On 2026-11-04, the public SmartRecruiters city search returned HTTP 200 and one Visakhapatnam role, Service Sales Engineer, released 2026-09-15. Direct detail fetch verified employer identifier Rotork1, India city, a 4,287-character cleaned description, and an official application link. |
| Inventrax | https://pms.inventrax.com/hiring?q=Vishakapatnam | Inventrax's official careers page links to its hiring portal. On 2026-11-05, the server-rendered search returned five roles; direct detail checks retained three active exact-city roles with 1,773–3,297-character descriptions and public application pages. Two roles marked "Deadline passed" were rejected. The employer spells the search location "Vishakapatnam"; native extraction normalizes it to Visakhapatnam. |
| SRI Tech Solutions Inc. | https://sritechsolutions.com/job-openings/?job__location_spec=visakhapatnam | SRI Tech Solutions official job openings board. On 2026-11-24, direct server fetch returned 7 postings; native extraction retained 3 active exact-city Visakhapatnam roles (Video Editor, Process Associate, US IT Recruiter) with 2,023–2,625-character descriptions and direct application links, while rejecting 4 non-Vizag roles (Hyderabad and USA). |
| Infinite Computer Solutions | https://sjobs.brassring.com/TGNewUI/Search/Home/Home?partnerid=26656&siteid=5008#keyWord=Visakhapatnam | Infinite Computer Solutions official BrassRing ATS (`partnerid=26656`, `siteid=5008`). On 2026-11-25, live BrassRing search API and detail `preLoadJSON` check returned 1 active exact-city Visakhapatnam role (*Senior Network Engineer*, `53868BR`, `jobid=60458`, updated `22-Nov-2026`, 2,209-character cleaned description) while excluding 49+ non-Vizag global roles. |
| PBL Transport Corporation | https://jobs.pbltransport.co.in/jobs/Careers | Official PBL Transport Corporation Zoho Recruit portal. On 2026-11-25, direct server extraction returned 44 published postings; native extraction retained 21 exact-city Visakhapatnam roles (`Publish: true`, minimum 842-character cleaned descriptions, experience/salary fields, and direct Zoho Recruit detail links) while rejecting 23 non-Vizag roles (Hyderabad, Chennai, Odisha, Kolkata, Pune, Thane, Surat, Anakapalle, and pan-India). |
| Phenom | https://careers.phenom.com/global/en/search-results?keywords=Visakhapatnam | Official Phenom People careers portal. On 2026-11-28, live server extraction returned `totalHits=1`, extracting 1 active exact-city Visakhapatnam role (*Technical Support Engineer - IX*, `P-104741`, `Phenom People Pvt Ltd`, `India`, `Full-Time`, `Customer Support`, 17 skills, 4,028-character cleaned description, and direct job URL) while excluding non-Vizag postings (e.g. 26 Hyderabad results) and expired postings. |
| Siemens | https://jobs.siemens.com/en_US/externaljobs/SearchJobs/Visakhapatnam?listFilterMode=1 | Official Siemens Avature careers portal. On 2026-11-30, live server extraction returned 5 active exact-city Visakhapatnam roles posted `24-Nov-2026` (`530380` *Disponent – Maintenance Planner*, `530379` *Quality Manager*, `530381` *System Engineer (Trouble Shooter/ Component Specialist)*, `530383` *Production Manager (Shift-In charge)*, `530382` *Logistic Supervisor*), all verifying `Company: Siemens Limited`, `Location(s): Visakhapatnam - Andhra Pradesh - India`, `Full-Time`, `On-site`, `Customer Services`, 3,475–5,586-character cleaned descriptions, and direct `JobDetail` URLs while excluding non-Vizag postings. |
| Shvintech India | https://shvintech.com/careers/ | Official Shvintech India WordPress careers portal (`shvintech.com`). On 2026-12-03, live server fetch returned 9 embedded structured postings; native extraction retained 1 exact Visakhapatnam role (*Java Full-Stack Developer - Fresher*, `id=6716`, `Vizag – Work From Office`, `Full-Time`, `Engineering`, `Fresher`, 14 skills, 965-character description/responsibilities/requirements, and official modal application on `/careers/`) while excluding 8 Hyderabad-only roles (`6774`, `6775`, `6776`, `6714`, `6715`, `6717`, `6718`, `6720`). |
| Hippo Cloud Technologies | https://www.hippoclouds.com/careers | Official Hippo Cloud Technologies Next.js careers portal (`hippoclouds.com`). On 2026-12-04, live server extraction parsed the RSC `initialJobs` payload and returned 2 active exact-Visakhapatnam roles published `2026-12-03` (*Customer Care Executive*, `HC-JOB-2026-4344`, `IT`, `Full-Time`, `On-site`, `Fresher`, `₹10,000 - ₹15,000`, closing `2027-01-30`; and *Business Development Manager (BDM)*, `HC-JOB-2026-7713`, `Marketing`, `Full-Time`, `On-site`, `1-4 years`, closing `2027-02-03`) with individual `/careers/<slug>` URLs while excluding non-Vizag, closed, and expired postings. |
| Swiggy | https://careers.smartrecruiters.com/SWIGGY?search=Visakhapatnam | Official Swiggy SmartRecruiters portal (`SWIGGY`, also powering `careers.swiggy.in/api/jobs.json` with 142 live postings). On 2026-12-05, live server extraction via `api.smartrecruiters.com/v1/companies/SWIGGY/postings?q=Visakhapatnam` returned `totalFound=3` and extracted 3 active exact-city India postings (*Growth Manager I* `6000000001589001` released `2026-11-18T13:00:23.093Z`, `Sales`, `Full-Time`, 3,741 chars; *Account Manager* `6000000001538550` released `2026-10-30T14:09:50.154Z`, `Sales`, `Full-Time`, `Executive`, 5,756 chars; *Sales Manager II* `6000000001407883` released `2026-09-15T07:17:54.467Z`, `Sales`, `Full-Time`, 2,691 chars) with direct `jobs.smartrecruiters.com/SWIGGY/...` URLs while excluding 139 non-Vizag postings. |

Fluentgrid vacancies are available in Vizag, but some offer a choice of Vizag or
Vijayawada. They are not exclusively single-city roles; the public location is
preserved rather than rewritten.

Posting IDs from the live check:

- Brandix: 60569344, 60604344, 60788644, 60894144, 60926844, 60971344,
  61010344, 60236244, 61089544, 60242644, 60216244, 60927444.
- GMR: 1448905733. This search returned one role; it is not a claim that every
  spelling/airport locality alias has been enumerated.
- WNS: 744000151296819, 744000105344195, 744000132561468.
- Asian Paints: 1319377300, 1443487000, 1444875400, 1445245000, 1442595800.
- IDFC FIRST Bank: P-228223 (Area Head - Affordable Mortgage Loans), P-229408 (Sales Manager - EIL).
- JLL: REQ543568 (Professional, PDS Projects), REQ513383 (Design Coordination Assistant).
- Marriott: P1-7199228-0, P1-7199249-0, P1-7090732-0, P1-7199285-0, P1-7169509-0.
- Accor: 106835, 114610, 114343, 110930, 110932, 109729, 109559, 108883.
- Amazon: 10394495, 10555915, 10514854, 10528078, 10438529.
- Fluentgrid: database-engineer-postgresql, functional-domain-expert,
  java-integration-expert, system-engineer, security-engineer,
  infrastructure-lead, it-security-lead,
  project-manager-electricity-utility-billing-system-implementation.
- Wipro: 207016 (Administrator L0 (Contract)), 212142 (Production Agent L1).
- Concentrix: R1765090 (Asst Manager, Operations).
- Cushman & Wakefield: R341772 (Planning Manager - (Data Center) - Vizag), R341771 (Project Lead/Head - (Data Center) - Vizag), R341132 (Manager, Retail Leasing), R321416 (Construction Manager - (Industrial Projects) - Vizag), R321413 (MEP/Electrical - Engineer - (Healthcare/Hospital/Industrial Projects) - Vizag).
- Credit Saison India: REQ-001807 (Relationship Manager - Secured Direct South ( AP ,TS & TN )), REQ-001792 (Sales Manager - Affordable HL & LAP - South ( AP & TS )), REQ-001958 (Credit Manager ( AP & TS)).

## Other official portals investigated in this batch

| Company | Finding / next verification needed |
| --- | --- |
| Miracle Software Systems | The general open-positions interface has client-side filters, but its server-rendered response includes current individual posting links. The detail pages are server-fetchable and expose JSON-LD job data; the native extractor filters by the employer's Miracle Heights location. |
| Patra India | Official Jibe API (`/api/jobs?location=Visakhapatnam`) returns 200 but ignores city parameter and lists US/Canada roles; no active Vizag openings verified |
| Mouri Tech | India careers page uses Ceipal ATS widget with API key, but Ceipal blocks external server requests (`400 This method is not allowed from outside of the Career Portal`); direct feed remains unverified |
| Symbiosys Technologies | Careers page is a general resume intake/mailto portal rather than an individual job vacancy feed |
| Biocon | Official locationsearch returned no rows; no live Vizag vacancy verified |
| Adani | SuccessFactors-style search URL returns 404; actual employer ATS city filter remains unverified |
| KONE | Official Workday Careers search for Visakhapatnam returns zero jobs; no current Vizag vacancy verified |
| Miracle Software Systems | The Vizag page identifies Miracle Heights as the Vizag campus but is not itself a vacancy feed; use the separate server-fetchable open-positions listing and its individual detail pages. |
| Dr. Reddy's Laboratories | Employer-owned `/jobs?options=3678&page=1` returns 403 to server-side fetching; the official public SmartRecruiters board and API now provide a fetchable city feed (verified above). |
| Cognizant | Official locations page confirms a Visakhapatnam office and links to a coordinate search, but that search currently ignores its location parameters and returns about 2,099 global jobs; direct backend access is Cloudflare-blocked |
| Stantec | Official India index contains 3 Visakhapatnam roles, but the stable page mixes 54 India-wide jobs and the city-search backend fails to return a durable filtered page. Kept private pending a working city endpoint |
| GITAM | Official careers page lists academic and non-academic openings across campuses; no durable Visakhapatnam-only vacancy filter was found |
| Pema Wellness | Official site identifies its Visakhapatnam location and broad career categories, but does not publish a current vacancy feed with individual application links |
| Hetero | Official careers content accepts general resumes by email and links to broad opportunities, but no current Visakhapatnam-only vacancy feed was found |
| Excel Global Solutions | Official SmartRecruiters API still exposes 11 Visakhapatnam records, but their release dates range from 2015 to 2017. Kept private because the feed appears stale rather than a current vacancy source |

Unverified entries remain private in admin. No outreach, applications or job
publication was performed during these read-only source checks.

## QA-2026-11-25-Miracle-Software-Systems-Verified-Careers

- Verified the official Miracle Software Systems open-positions listing and current Miracle Heights roles by direct server fetch. Three job detail pages returned HTTP 200 with structured titles, location, experience and descriptions; the native parser retains the exact Vizag campus and rejects other campuses. Added an exact-record migration for `Miracle software systems` (Supabase ID `fa85ccd8-f0e1-4b61-aba9-3ee90e4b221a`) and activated that company for directory publication.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and scraper verification are recorded separately.
- Verification: Miracle regression and `git diff --check` passed. This records source and unit-test checks only, not E2E evidence.
- Full company-career suite: 63 passed, 0 failed.

## QA-2026-11-25-Infinite-And-PBL-Verified-Careers

- Inspected unapproved IT & Software and major Vizag employers in Supabase:
  - **Verified & approved**: **Infinite Computer Solutions** (`a5c59cbe-11aa-41d4-a0ca-c2a94326687d`, BrassRing `partnerid=26656`, `siteid=5008`, 1 live exact Visakhapatnam role `60458`) and **PBL Transport Corporation** (`040c50a3-7411-4c6d-9f58-e5a8e574d52c`, Zoho Recruit `jobs.pbltransport.co.in/jobs/Careers`, 21 live exact Visakhapatnam roles, 23 non-Vizag roles excluded).
  - **Inspected and kept unapproved (no live exact-city fetchable Vizag feed)**: Tech Mahindra (`CurrentOpportunity.aspx` / `BPSOpportunity.aspx`, no Vizag openings), Infosys (`career.infosys.com/joblist`, HTTP 403), TCS (`tcs.com/careers/india`, HTTP 403), CGI (`cgi.njoyn.com`, 0 Vizag openings), Hexaware Technologies (`jobs.hexaware.com` Oracle Cloud `CX_1`, 243 global jobs, 0 Visakhapatnam/Vizag), PwC (`pwc.wd3.myworkdayjobs.com/Global_Experienced_Careers`, 0 Visakhapatnam), Bank of America (`careers.bankofamerica.com` / `ghr.wd1.myworkdayjobs.com`, 0 Visakhapatnam), SITA (`careers.sita.aero/api/jobs`, 0 Visakhapatnam), iMerit (`imerit.ai/careers/`, LinkedIn redirect only), TekWissen (`tekwissen.com/career/india/`, static corporate page), Eximietas Design (`eximietas.design/careers/`, 18 postings, 0 Visakhapatnam), Livspace (`careers.livspace.com/livspace/` Zwayam `MTU5MTk=`, 88 jobs, 0 Visakhapatnam/Vizag), Amneal Pharmaceuticals (Oracle Cloud `CX`, 0 Visakhapatnam/Vizag), Kotak Mahindra Bank (Oracle Cloud `CX`/`CX_4001`, 0 Visakhapatnam/Vizag), Genpact (Workday `External_Careers`, 0 Visakhapatnam/Vizag).
- Functional E2E: Not tested. Mobile UI: Not tested. Source and scraper verification are recorded separately.
- Verification: `node --test tests/company-career-fetch.test.mjs` (65 passed, 0 failed) and `git diff --check` passed.

## QA-2026-11-28-Phenom-Verified-Careers

- Inspected 10 unapproved IT & Software and major Vizag employers in Supabase:
  - **Verified & approved**: **Phenom** (`4c6e8508-b20a-40da-bf67-96e4841fda20`, `https://careers.phenom.com/global/en/search-results?keywords=Visakhapatnam`, 1 active exact-city Visakhapatnam role *Technical Support Engineer - IX*, `P-104741`, 4,028-character cleaned description, `Phenom People Pvt Ltd`, `India`; non-Vizag and expired roles excluded). Synced via two-step PATCH (`verified_careers_url`, `is_directory_approved = true`, `is_active_for_scrape = true`) and verified anon REST visibility.
  - **Inspected and kept unapproved**:
    - **DBS Bank**: `dbs.wd3.myworkdayjobs.com/wday/cxs/dbs/DBS_Careers/jobs` (`searchText: "Vizag"`) returned `total: 4` (including `MVP Colony, Vizag`), then subsequent Workday requests from this IP were rate-limited with HTTP 429 before detail pages could be verified; `dbs.taleo.net` failed to fetch.
    - **Cyient**: Zwayam (`careers.cyient.com/cyient/`, `companyId=MTU0ODY=`), 247 live postings, 0 Visakhapatnam/Vizag roles.
    - **Sutherland**: Shazamme (`jobs.sutherlandglobal.com`, `dudaSiteID=76755cce` `Get Jobs`), 431 live postings, 0 Visakhapatnam/Vizag roles.
    - **Cactus Communications**: Jibe API (`jobs.cactusglobal.com/api/jobs`), 0 Visakhapatnam/Vizag roles (remote-first global pool).
    - **Infinx**: JazzHR (`infinx.applytojob.com/apply/jobs/`), 12 open positions, all US/Remote, 0 Visakhapatnam/Vizag roles.
    - **3i Infotech**: PeopleStrong (`3icareers.peoplestrong.com`), SPA with Incapsula protection (`/_Incapsula_Resource`), no public server-fetchable Vizag feed verified.
    - **Larsen & Toubro**: PeopleStrong (`larsentoubrocareers.peoplestrong.com`), SPA with Incapsula protection, no public server-fetchable Vizag feed verified.
    - **Airtel**: `careers.airtel.com` SPA calls auth-gated `careersapi.airtel.com`; `airtel.darwinbox.in/ms/candidateapi/job/allJobs` returned HTTP 403 Cloudflare block.
    - **Laurus Labs**: `lauruslabs.com/careers` and `/careers.php` returned HTTP 404; homepage exposes no public ATS vacancy feed.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.
- Verification: `node --test tests/company-career-fetch.test.mjs` (66 passed, 0 failed) and `git diff --check` passed.

## QA-2026-11-30-Siemens-Verified-Careers

- Inspected 10 unapproved IT & Software and major Vizag employers in Supabase:
  - **Verified & approved**: **Siemens** (`377a6639-aee6-4a38-95f0-a96fd23e06d1`, `https://jobs.siemens.com/en_US/externaljobs/SearchJobs/Visakhapatnam?listFilterMode=1`, 5 active exact-city Visakhapatnam roles posted `24-Nov-2026`: `530380` *Disponent – Maintenance Planner*, `530379` *Quality Manager*, `530381` *System Engineer (Trouble Shooter/ Component Specialist)*, `530383` *Production Manager (Shift-In charge)*, `530382` *Logistic Supervisor*; `Company: Siemens Limited`, `Location(s): Visakhapatnam - Andhra Pradesh - India`, 3,475–5,586-character cleaned descriptions, excluding non-Vizag roles). Synced via two-step PATCH (`verified_careers_url`, `is_directory_approved = true`, `is_active_for_scrape = true`) and verified anon REST visibility.
  - **Inspected and kept unapproved**:
    - **DBS Bank**: `dbs.wd3.myworkdayjobs.com/wday/cxs/dbs/DBS_Careers/jobs` (`searchText: "Vizag"`) returned `total: 4` (`MVP Colony, Vizag`), then hit Cloudflare HTTP 429 rate-limit (`cf-mitigated: challenge`) on repeat checks.
    - **Inspiredge IT Solutions**: Stored DB URL (`www.inspiredgeitsolutions.com/careers`) failed DNS; real site (`inspiredgeit.com/jobs/?selected_location=visakhapatnam`) exposes 15 Visakhapatnam listings on WordPress Simple Job Board, all showing `Posted 3 years ago` (stale feed; `inspiredge.kekahire.com` failed DNS).
    - **Epam Systems**: `www.epam.com/careers/job-listings` returned HTTP 403 bot/WAF block.
    - **Maple Software**: Stored URL (`www.maplesoftware.com/careers`) redirected to HugeDomains (HTTP 403); real domain (`www.maple-software.com`) returned HTTP 404 on `/careers`.
    - **ABB**: Official Phenom portal (`careers.abb/global/en/search-results`) returned `totalHits: 0` for `Visakhapatnam` and `Vizag`.
    - **Alstom Transportation**: Official SuccessFactors portal (`jobsearch.alstom.com`) returned 0 Visakhapatnam/Vizag roles.
    - **KPMG Assurance and Consulting Services LLP**: Official Oracle Cloud Recruiting (`ejgk.fa.em2.oraclecloud.com`, `CX_3` & `CX_3001`) returned `TotalJobsCount: 0` for `Visakhapatnam` and `Vizag`.
    - **Phonepe**: `www.phonepe.com/careers/job-openings/` returned static Gatsby shell with `hasVizag: false`.
    - **Flipkart**: `www.flipkartcareers.com` links to TurboHire SPA (`flipkart.turbohire.co`) whose API returned `401 Authorization has been denied`.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.
- Verification: `node --test tests/company-career-fetch.test.mjs` (67 passed, 0 failed) and `git diff --check` passed.

## QA-2026-12-03-Shvintech-Verified-Careers

- Inspected 10 unapproved IT & Software and major Vizag employers in Supabase:
  - **Verified & approved**: **Shvintech India** (`54242be9-8056-43ce-8bbc-5ec2b42bc2df`, `https://shvintech.com/careers/`, 1 active exact Visakhapatnam role *Java Full-Stack Developer - Fresher*, `id=6716`, `Vizag – Work From Office`, `Engineering`, `Full-Time`, `Fresher`, 14 skills, 965-character cleaned description/responsibilities/requirements, excluding 8 Hyderabad roles). Synced via two-step PATCH (`verified_careers_url`, `is_directory_approved = true`, `is_active_for_scrape = true`) and verified anon REST visibility (`count=1`, `approved=True`, `match=True`, `active=True`).
  - **Inspected and kept unapproved**:
    - **Kairos Technologies**: `https://kairostech.com/current-openings/` lists 18 live roles across Irving, TX, U.S.A., and Hyderabad; `?location=Visakhapatnam` returned 0 jobs.
    - **Winspire Tech**: `https://winspiretech.co/careers/` embeds a Bandyl workspace iframe (`bandyl.com/api/iframe`) with no public Vizag job feed; `www.winspiretech.com` failed fetch.
    - **Cloudxtreme**: `https://cloudxtreme.com/join-us/` lists 2 generic May 2024 Workday posts with Alpharetta, GA contact info and 0 Visakhapatnam/Vizag roles.
    - **Arbhasoft**: `https://arbhasoft.com/career/` is a corporate SAP services page without individual vacancy listings.
    - **Vando Intech Pvt ltd**: `https://vandointech.com/careers` redirects to `/lander` (parked domain).
    - **ToggleNow**: `https://togglenow.com/careers/` uses a generic Apply Now popup with offices in Austin, TX, Hyderabad, Pune, UK, and Singapore; no Vizag vacancy feed.
    - **TELUS Digital AI Data Solutions**: `https://www.telusdigital.com/careers` and `https://jobs.telusdigital.com/en_US/careers/SearchJobs/Visakhapatnam` returned HTTP 403 Cloudflare challenge.
    - **Indusind Bank**: Workline `POST https://app1100.workline.hr/rec/TAServices.asmx/GetCurrentopening` returned HTTP 200 with 2 active openings, 0 in Visakhapatnam/Vizag.
    - **Granules India**: `GET https://careers.mygranules.com/api/jobs` returned HTTP 200 with 4 active openings (all `Head office`), 0 in Visakhapatnam/Vizag.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.
- Verification: `node --test tests/company-career-fetch.test.mjs` (68 passed, 0 failed) and `git diff --check` passed.


## QA-2026-12-04-Hippo-Cloud-Verified-Careers

- Inspected 10 unapproved IT & Software and major Vizag employers in Supabase:
  - **Verified & approved**: **Hippo Cloud Technologies** (`9d25b1d5-a347-46ec-beb7-6f0942261c06`, `https://www.hippoclouds.com/careers`, 2 active exact-Visakhapatnam roles published `2026-12-03`: *Customer Care Executive* `HC-JOB-2026-4344`, `IT`, `Full-Time`, `On-site`, `Fresher`, `₹10,000 - ₹15,000`, `https://www.hippoclouds.com/careers/customer-care-executive-4344`; and *Business Development Manager (BDM)* `HC-JOB-2026-7713`, `Marketing`, `Full-Time`, `On-site`, `1-4 years`, `https://www.hippoclouds.com/careers/business-development-manager-bdm-7713`; non-Vizag, closed, and expired roles excluded). Synced via two-step PATCH (`verified_careers_url`, `is_directory_approved = true`, `is_active_for_scrape = true`) and verified anon REST visibility (`approved=True`, `active=True`, `verified_careers_url=https://www.hippoclouds.com/careers`).
  - **Inspected and kept unapproved**:
    - **CES**: `https://cesltd.com/jobs/` (`wp-job-openings` / `POST /wp-admin/admin-ajax.php` `action=jobfilter&awsm_job_spec[job-location]=161`) returned 1 Vizag listing (*Oracle Cloud Finance Functional Lead*), but its `JobPosting` `datePosted` is `2025-07-31T14:06:12+00:00` (>16 months old, stale).
    - **EPSoft Technologies**: `https://www.epsoftinc.com/career/` embeds Zoho Recruit (`epsoftinc.zohorecruit.in`), which returns `"epsoftinc.zohorecruit.in does not exist."` (HTTP 200 error page).
    - **Spotmies Llp**: `https://www.spotmies.com/careers` currently shows `Open Positions: Showing 0 of 0 roles`.
    - **Tanasvi Technologies**: `https://www.tanasvi.com` (`/careers` and `/career`) serves a generic corporate fallback without active job listings.
    - **Millennium Software Solutions**: `https://millenniumsoftsol.com/careers` returned HTTP 404; homepage exposes no public vacancy feed.
    - **Mahathi Software**: `https://www.mahathi.com/careers` returned HTTP 404; homepage exposes no public vacancy feed.
    - **GRUNDFOS**: Official SuccessFactors portal (`https://jobs.grundfos.com/search/?q=&locationsearch=Visakhapatnam` and `locationsearch=Vizag`) returned HTTP 200 with 0 active Visakhapatnam/Vizag rows.
    - **Bajaj Finserv**: `https://www.bajajfinserv.in/careers` redirects to homepage without a job feed; `https://www.bajajfinservmarkets.in/careers` links to Darwinbox (`hrisbdirect.darwinbox.in/ms/candidate/careers`), whose `allJobs` API returned HTTP 403 Cloudflare challenge.
    - **Sodexo**: `https://accesshr.in.sodexo.com/backend/api/jobs/get_ijp_mrfs_associate?state=2&limit=500` exposes internal/referral IJP listings (`is_ijp: "Yes"`, `Employee_Referral_Policy.pdf`) with `.docx` JD attachments, 11–51 char `short_desc`, and Kirandul (CG) sites mislabelled as `VISAKHAPATNAM`, with no strict Vizag-filtered external public URL.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.
- Verification: `node --test tests/company-career-fetch.test.mjs` (72 passed, 0 failed) and `git diff --check` passed.

## QA-2026-12-04-Batch2-Unapproved-Inspection

- Inspected 10 unapproved IT & Software and major Vizag employers in Supabase (`0` verified with live exact Visakhapatnam roles; all `10` kept unapproved):
  - **Tessolve** (`e234fb62-d52a-4bdb-b003-0097c9191c57`): Official Phenom People portal (`https://careers.tessolve.com/in/en/search-results`) returned HTTP 200 with `108` total roles across Bengaluru (61), Chennai (9), Hsinchu (8), Hyderabad (6), etc., and `totalHits: 0` for `Visakhapatnam`, `Vishakhapatnam`, `Vishakapatnam`, `Vizag`, and `Andhra Pradesh`.
  - **SoftClouds** (`834a3466-361b-4830-bac7-e0f7d9c283fa`): `https://www.softclouds.com/careers/` returned HTTP 404; `https://www.softclouds.com/our-careers.html` embeds Zoho Recruit (`https://softclouds.zohorecruit.com/jobs/Careers`), which returned HTTP 200 with `6` live openings (3 Hyderabad, 2 San Diego, 1 Remote India) and `0` Visakhapatnam/Vizag roles.
  - **S2 Integrators** (`4fe3e197-a3dc-48c6-932c-9bdbbea2a8d0`): `https://s2integrators.com/careers/` returned HTTP 404; official site lists India offices in Chennai, Bengaluru, and Hyderabad with no Visakhapatnam office or public vacancy feed.
  - **Tilicho Labs** (`487e24ab-d37d-4c88-80cd-33d534e14cad`): `https://www.tilicholabs.com/` returned HTTP 200 without Vizag roles; `https://tilicho.in/careers` lists `5` open roles across Hyderabad, Bangalore, and Singapore (`0` Visakhapatnam/Vizag roles across the listing and all 5 role detail pages; `tilicho.kekahire.com` failed DNS).
  - **Synstack Technologies** (`edc59dd9-3ccd-4fe8-98b3-543d9a23472b`): `https://www.synstacktech.com/` returned HTTP 200 listing its MVP Colony, Visakhapatnam offshore office address without a public job vacancy feed or ATS portal.
  - **HashTek Solutions** (`65c26e2e-5bc2-4e94-b2b4-eb927b05bc17`): `https://www.hashteksolutions.com/` returned HTTP 200 as an IT training and internship site without a corporate job vacancy feed.
  - **Evolutyz It Services** (`1406c01c-3b23-4410-8f6b-26bd9e36bae9`): `https://www.evolutyz.com/careers/` Vite SPA bundle (`ED` array) lists `18` open roles (all US/Remote, `0` Visakhapatnam/Vizag roles), and its linked JobDiva portal (`www1.jobdiva.com/portal/?a=ypjdnw9x9n5kkap9z4zfryddgm7fhi08a0eld9fomnporaex00hs1joae8bqaiks&compid=0`) returned `hasVizag: false`.
  - **Tata Communications** (`3ebe7013-3c94-4efa-96c2-3b38b3d71b64`): `https://www.tatacommunications.com/careers/` returned HTTP 404 linking to `https://jobs.tatacommunications.com/home` (Flutter web SPA); querying its Spire2Grow public aggregation API (`https://io.spire2grow.com/ies/v1/p/requisition/aggregation/_search?`, `WorkspaceId: TCLPROD-c62po`) returned HTTP 200 with `225` total openings across `27` cities (including `Chittoor, Andhra Pradesh`: 1) and `0` Visakhapatnam/Vizag roles.
  - **Delhivery** (`9c50b5f4-1465-4892-ba69-6d2dc73bbb06`): `https://www.delhivery.com/careers` serves a Nuxt SPA shell (`9,187` bytes) without embedded job data, and its Darwinbox portal (`https://delhivery.darwinbox.in/ms/candidateapi/job/allJobs`) returned HTTP 403 Cloudflare block.
  - **Volvo Group** (`4a05e2c6-b3d4-4f93-b654-9317a1281589`): `https://www.volvogroup.com/en/careers.html` links to SuccessFactors (`https://jobs.volvogroup.com/`); querying `https://jobs.volvogroup.com/search/?q=&locationsearch=...` returned HTTP 200 with `0` active job rows for `Visakhapatnam`, `Vishakhapatnam`, `Vishakapatnam`, `Vizag`, and `Andhra Pradesh`.
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live verification recorded separately.
- Verification: `node --test tests/company-career-fetch.test.mjs` (72 passed, 0 failed) and `git diff --check` passed.

## QA-2026-12-05-Swiggy-Verified-Careers

- Inspected 10 unapproved IT & Software and major Vizag employers in Supabase:
  - **Verified & approved**: **Swiggy** (`19158b48-ed7e-46f2-a4cd-58cf4944dde6`, `https://careers.smartrecruiters.com/SWIGGY?search=Visakhapatnam`, 3 active exact-city Visakhapatnam roles from SmartRecruiters `SWIGGY`, also cross-verified against `https://careers.swiggy.in/api/jobs.json` 142 postings: *Growth Manager I* `6000000001589001` released `2026-11-18T13:00:23.093Z`, `Sales`, `Full-Time`, 3,741 chars; *Account Manager* `6000000001538550` released `2026-10-30T14:09:50.154Z`, `Sales`, `Full-Time`, `Executive`, 5,756 chars; *Sales Manager II* `6000000001407883` released `2026-09-15T07:17:54.467Z`, `Sales`, `Full-Time`, 2,691 chars; 139 non-Vizag postings excluded). Synced via two-step PATCH (`verified_careers_url`, `is_directory_approved = true`, `is_active_for_scrape = true`) and verified anon REST visibility (`count=1`, `is_directory_approved=true`, `is_active_for_scrape=true`, `verified_careers_url=careers_url`).
  - **Inspected and kept unapproved**:
    - **Erankey IT Services Pvt Ltd** (`0304bbc3-d500-4d06-b33f-3fcbe6ee462b`): Stored DB URL `www.erankeyitservices.com/careers` does not resolve; real official site `https://e-keyit.com/jobs/` (`jm-ajax/get_listings/`) returns 1 expired listing (`post-280` *Sr. US IT Recruiter*, `status-expired`, `datetime="2023-07-20"`, `Posted 3 years ago`, stale feed).
    - **Allvy Software Solutions** (`96d58262-5320-4ed4-b112-e492d0d85eba`): Official site `https://allvy.com/careers/` (HTTP 200) is a WordPress Contact Form 7 resume-intake page with no job openings or Vizag vacancy feed.
    - **Fixity Technologies** (`41bb13e5-295c-4aea-871c-268a7c3e7b4b`): Official site `https://fixitytech.com/careers` embeds a Ceipal ATS widget (`careerapi.ceipal.com/careerPortalWidget/`), which blocks external server requests (`HTTP 400: This mehtod is not allowed from outside of the Career Portal.`).
    - **Macsof** (`6b9363b3-4d1b-4c08-a216-5a4ac8127d2e`): Official site `https://macsof.com/` (HTTP 200) exposes no `/careers` route (`https://macsof.com/careers` timed out; `/careers.html` and `/career` returned HTTP 404) and no public vacancy feed.
    - **SoftAge Information Technology Limited** (`a76a98cc-40fc-4119-948b-9d6b27dfbdd7`): Official site `https://www.softage.net/careers` (HTTP 200) is a static corporate overview with no active job listings or Vizag vacancy feed.
    - **Siemens Energy** (`f6505876-493b-42da-941b-62c096c39935`): Official `jobs.siemens-energy.com/en_US/jobs` redirects to `https://jobs.omterra.com/en_US/Jobs` (Omterra Avature portal); `SearchJobs/Visakhapatnam` returns HTTP 404, and all category `SearchJobs*` pages (`Engineering`, `Sales`, `Manufacturing`, `CS`, `IT`, `PM`, `Finance`) returned `0` Visakhapatnam/Vizag roles.
    - **Pfizer Healthcare India Private Limited** (`12c22754-5fc6-4e11-9f70-5dac0fa4186b`): `https://www.pfizer.com/about/careers` returned HTTP 403 Cloudflare block, and `https://pfizer.wd1.myworkdayjobs.com/wday/cxs/pfizer/PfizerCareers/jobs` returned HTTP 429 rate-limit/challenge.
    - **Indus Towers** (`3df56663-571a-4afe-b370-4d4b5da6c354`): `https://www.industowers.com/careers/` links to Oracle Cloud Recruiting (`https://ebig.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX`), which currently returns HTTP 503 (`Service Unavailable - DNS failure` via Akamai EdgeSuite).
    - **Tata Capital** (`e1f8b94c-4938-48eb-9480-b8fd09c38ee3`): `https://www.tatacapital.com/careers.html` (HTTP 200) is a corporate careers overview without a public job feed or linked ATS (`careers.tatacapital.com` failed fetch; `tatacapital.darwinbox.in/ms/candidateapi/job/allJobs` returned HTTP 500 `Invalid subdomain: tatacapital`).
- Functional E2E: Not tested. Mobile UI: Not tested. Source and live extractor verification recorded separately.
- Verification: `node --test tests/company-career-fetch.test.mjs` (73 passed, 0 failed) and `git diff --check` passed.
