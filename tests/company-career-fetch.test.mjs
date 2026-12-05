import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizeUrlForCompare,
  extractCanonicalJobPostingId,
  cleanCompanyForDedupe,
  cleanTitleForDedupe,
  normalizeCompanyTitleKey,
  isVizagEligibleJobLocation,
  resolveCompanyJobApplyLink,
  buildCompanyExistingJobIndex,
  shouldSkipCompanyCareerJob,
  fetchAndClassifyCompanyJobs,
  optimizeSingleCompanyJob,
  publishSingleCompanyJob,
  runSingleCompanyCareerPipeline,
  getCompanyTitleDedupeKeys,
  findUpgradeableThirdPartyMatches,
} from '../src/lib/companyCareerFetchAutomation.js';
import { isCompanyCareerPosting } from '../src/lib/jobDirectPosting.js';
import { resolveCanonicalCareerPortalUrl, parseConduentSearchJobs, parseSuccessFactorsVizagJobs, parseInnocitoVizagJobs, scrapeVerifiedVizagPortal, VERIFIED_VIZAG_PORTALS } from '../supabase/functions/fetch-external-jobs/company-careers.ts';

test('Growww Tech reads current exact-city job schema from employer pages', async () => {
  const originalFetch = globalThis.fetch;
  const detail = (title, city = 'Visakhapatnam', validThrough = '2027-03-21') => `<script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title, hiringOrganization: { name: 'Growww Tech' }, jobLocation: { address: { addressLocality: city } }, validThrough, description: '<p>Own the customer pipeline, support the team, and deliver reliable outcomes for clients every working day.</p>' })}</script>`;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/careers')) return new Response(`<script type="application/ld+json">${JSON.stringify({ '@type': 'ItemList', itemListElement: [{ url: 'https://growwwtech.com/careers/sales-team-lead' }, { url: 'https://growwwtech.com/careers/remote-role' }, { url: 'https://growwwtech.com/careers/expired-role' }] })}</script>`);
    if (url.endsWith('/sales-team-lead')) return new Response(detail('Sales Team Lead'));
    if (url.endsWith('/remote-role')) return new Response(detail('Remote Role', 'Hyderabad'));
    return new Response(detail('Expired Role', 'Visakhapatnam', '2026-01-01'));
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['growww tech'], 'Growww Tech');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Sales Team Lead');
    assert.equal(result.structuredJobs[0].apply_link, 'https://growwwtech.com/careers/sales-team-lead');
  } finally { globalThis.fetch = originalFetch; }
});

test('DMart reads active Visakhapatnam roles from its official SuccessFactors pages', async () => {
  const originalFetch = globalThis.fetch;
  const link = '/ASL/job/GRN-OFFICERS-Visa/1369732766/';
  globalThis.fetch = async (input) => String(input).includes('/search/')
    ? new Response(`<a class="jobTitle-link" href="${link}">GRN OFFICERS</a><div id="job-1369732766-desktop-section-location-value">Visakhapatnam, Andhra Pradesh</div>`)
    : new Response(`<meta itemprop="validThrough" content="Wed Dec 30 23:59:00 UTC 2026"><meta itemprop="hiringOrganization" content="avenuesupe"><h1 id="job-title" itemprop="title">GRN OFFICERS</h1><span class="jobGeoLocation">Visakhapatnam, Andhra Pradesh</span><span itemprop="description" class="jobdescription"><p>Coordinate store inventory receipts and reconcile records with the team. Review purchase documents and support daily store operations accurately.</p></span>`);
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['dmart - avenue supermarts ltd'], 'DMart - Avenue Supermarts Ltd');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'GRN OFFICERS');
    assert.equal(result.structuredJobs[0].apply_link, `https://careers.dmartindia.com${link}`);
  } finally { globalThis.fetch = originalFetch; }
});

test('Expired Phenom postings are rejected even when present in search results', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('search-results')) return new Response(`{"eagerLoadRefineSearch":${JSON.stringify({ data: { jobs: [1, 2].map((id) => ({ jobId: `P-${id}`, title: `Role ${id}`, city: 'Visakhapatnam' })) } })}}`);
    const expired = String(url).includes('/P-1/');
    return new Response(`{"jobDetail":${JSON.stringify({ data: { job: { title: 'Current role', location: 'Visakhapatnam', expiryDate: expired ? '2000-01-01' : '2999-01-01', description: '<p>Detailed responsibilities for the current Vizag vacancy, with qualifications and relevant skills for candidates.</p>' } } })}}`);
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['idfc first bank'], 'IDFC FIRST Bank');
    assert.equal(result.count, 1);
    assert.match(result.structuredJobs[0].apply_link, /\/P-2\//);
    assert.match(result.structuredJobs[0].description, /Detailed responsibilities/);
  } finally { globalThis.fetch = originalFetch; }
});

test('SuccessFactors reads result rows once and rejects non-Vizag or external links', () => {
  const row = (href, location) => `<tr class="data-row"><td><a href="${href}" class="jobTitle-link">Engineer</a><a href="${href}" class="jobTitle-link">Engineer</a><span class="jobLocation">${location}</span></td></tr>`;
  const html = row('/job/Vizag/123/', 'Visakhapatnam, India') + row('/job/Pune/456/', 'Pune, India') + row('https://unrelated.example/job/1', 'Visakhapatnam');
  const jobs = parseSuccessFactorsVizagJobs(html, VERIFIED_VIZAG_PORTALS.brandix, 'Brandix');
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].apply_link, 'https://careers.brandix.com/job/Vizag/123/');
});

test('Wipro official recruiting API retains active exact-city jobs with scoped descriptions', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const value = String(url);
    if (value.endsWith('/services/recruiting/v1/jobs')) {
      assert.equal(options?.method, 'POST');
      return Response.json({ jobSearchResult: [
        { response: { id: '207016', unifiedStandardTitle: 'Administrator L0', unifiedUrlTitle: 'ADMINISTRATOR-L0', unifiedStandardEnd: '2999-12-03', sfstd_jobLocation_obj: ['Visakhapatnam'], jobLocationCountry: ['India'], custRMKMappingPicklist: ['Cloud'] } },
        { response: { id: '207017', unifiedStandardTitle: 'Other City Role', unifiedUrlTitle: 'OTHER-CITY-ROLE', unifiedStandardEnd: '2999-12-03', sfstd_jobLocation_obj: ['Hyderabad'], jobLocationCountry: ['India'] } },
        { response: { id: '207018', unifiedStandardTitle: 'Expired Role', unifiedUrlTitle: 'EXPIRED-ROLE', unifiedStandardEnd: '2000-01-01', sfstd_jobLocation_obj: ['Visakhapatnam'], jobLocationCountry: ['India'] } },
      ] });
    }
    assert.equal(value, 'https://careers.wipro.com/job/ADMINISTRATOR-L0/207016-en_US/');
    return new Response('<span itemprop="description" class="rtltextaligneligible"><div><p>Detailed official Wipro responsibilities, required technical skills, service delivery expectations, and candidate qualifications.</p></div></span></div><span>Visakhapatnam</span>');
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.wipro, 'Wipro');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Administrator L0');
    assert.equal(result.structuredJobs[0].category, 'Cloud');
    assert.equal(result.structuredJobs[0].apply_link, 'https://careers.wipro.com/job/ADMINISTRATOR-L0/207016-en_US/');
    assert.match(result.structuredJobs[0].description, /Detailed official Wipro responsibilities/);
  } finally { globalThis.fetch = originalFetch; }
});

test('Concentrix employer job data retains only open exact-city Workday applications', async () => {
  const originalFetch = globalThis.fetch;
  const posting = (overrides = {}) => ({
    ats_external_id: 'R1765090', job_title: 'Asst Manager, Operations', city: 'Visakhapatnam', country: 'India',
    job_category: 'Contact Center', job_type: 'full_time', allow_applications: '1', publish_on_job_listing: '1',
    long_description: '<p>Lead contact-center operations, coach teams, manage performance targets, and deliver strong customer outcomes.</p>',
    apply_url: 'https://cnx.wd1.myworkdayjobs.com/external_global/job/IND-Visakhapatnam/Asst-Manager--Operations_R1765090/apply',
    workday_job_requisition_data: { status: { id: 'OPEN' }, company: { descriptor: 'Concentrix Daksh Services India Private Limited' } },
    ...overrides,
  });
  globalThis.fetch = async (url) => {
    assert.equal(String(url), VERIFIED_VIZAG_PORTALS.concentrix);
    const payload = { data: [
      posting(),
      posting({ ats_external_id: 'R1765091', city: 'Hyderabad', apply_url: 'https://cnx.wd1.myworkdayjobs.com/external_global/job/IND-Hyderabad/Other_R1765091/apply' }),
      posting({ ats_external_id: 'R1765092', workday_job_requisition_data: { status: { id: 'CLOSED' }, company: { descriptor: 'Concentrix Daksh Services India Private Limited' } }, apply_url: 'https://cnx.wd1.myworkdayjobs.com/external_global/job/IND-Visakhapatnam/Closed_R1765092/apply' }),
    ] };
    return new Response(`<script type="application/json" id="jobsData">${JSON.stringify(payload)}</script>`);
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.concentrix, 'Concentrix');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Asst Manager, Operations');
    assert.equal(result.structuredJobs[0].category, 'Contact Center');
    assert.match(result.structuredJobs[0].apply_link, /R1765090\/apply$/);
  } finally { globalThis.fetch = originalFetch; }
});

test('Cushman & Wakefield official Workday portal retains active Vizag roles and rejects closed or non-Vizag roles', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const value = String(url);
    if (value.endsWith('/wday/cxs/cw/External/jobs')) {
      assert.equal(options?.method, 'POST');
      return Response.json({
        total: 3,
        jobPostings: [
          {
            title: 'Planning Manager - (Data Center) - Vizag',
            externalPath: '/job/Hyderabad-India/Planning-Manager----Data-Center----Vizag_R341772',
            locationsText: 'Hyderabad, India',
            bulletFields: ['R341772'],
          },
          {
            title: 'Project Lead - Pune',
            externalPath: '/job/Pune-India/Project-Lead_R341773',
            locationsText: 'Pune, India',
            bulletFields: ['R341773'],
          },
          {
            title: 'Closed Manager - Vizag',
            externalPath: '/job/Hyderabad-India/Closed-Manager_R341774',
            locationsText: 'Hyderabad, India',
            bulletFields: ['R341774'],
          },
        ],
      });
    }
    if (value.includes('R341772')) {
      return Response.json({
        jobPostingInfo: {
          id: 'R341772',
          title: 'Planning Manager - (Data Center) - Vizag',
          jobReqId: 'R341772',
          location: 'Hyderabad, India',
          canApply: true,
          timeType: 'Full-Time',
          externalUrl: 'https://cw.wd1.myworkdayjobs.com/External/job/Hyderabad-India/Planning-Manager----Data-Center----Vizag_R341772',
          jobDescription: '<p>Oversee project schedules, engineering coordination, site delivery milestones, and commissioning readiness for our Vizag data center development.</p>',
        },
      });
    }
    if (value.includes('R341773')) {
      return Response.json({
        jobPostingInfo: {
          id: 'R341773',
          title: 'Project Lead - Pune',
          jobReqId: 'R341773',
          location: 'Pune, India',
          canApply: true,
          timeType: 'Full-Time',
          externalUrl: 'https://cw.wd1.myworkdayjobs.com/External/job/Pune-India/Project-Lead_R341773',
          jobDescription: '<p>Deliver civil engineering works and project management strictly for the Pune site.</p>',
        },
      });
    }
    if (value.includes('R341774')) {
      return Response.json({
        jobPostingInfo: {
          id: 'R341774',
          title: 'Closed Manager - Vizag',
          jobReqId: 'R341774',
          location: 'Hyderabad, India',
          canApply: false,
          timeType: 'Full-Time',
          externalUrl: 'https://cw.wd1.myworkdayjobs.com/External/job/Hyderabad-India/Closed-Manager_R341774',
          jobDescription: '<p>This closed requisition is no longer taking candidate applications for Vizag.</p>',
        },
      });
    }
    throw new Error(`Unexpected URL in test: ${value}`);
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['cushman & wakefield'], 'Cushman & Wakefield');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Planning Manager - (Data Center) - Vizag');
    assert.equal(result.structuredJobs[0].company, 'Cushman & Wakefield');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].apply_link, 'https://cw.wd1.myworkdayjobs.com/External/job/Hyderabad-India/Planning-Manager----Data-Center----Vizag_R341772');
    assert.match(result.structuredJobs[0].description, /Vizag data center development/);
  } finally { globalThis.fetch = originalFetch; }
});

test('Credit Saison India official Workday portal retains active Vizag roles and rejects closed or non-Vizag roles', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const value = String(url);
    if (value.endsWith('/wday/cxs/saison/Credit_Saison_India/jobs')) {
      assert.equal(options?.method, 'POST');
      return Response.json({
        total: 3,
        jobPostings: [
          {
            title: 'Relationship Manager - Secured Direct South ( AP ,TS & TN )',
            externalPath: '/job/Hyderabad/Relationship-Manager---Secured-Direct_REQ-001807',
            locationsText: '30 Locations',
            bulletFields: ['REQ-001807'],
          },
          {
            title: 'Branch Manager - Delhi',
            externalPath: '/job/Delhi/Branch-Manager_REQ-001808',
            locationsText: 'Delhi, India',
            bulletFields: ['REQ-001808'],
          },
          {
            title: 'Closed Manager - Visakhapatnam',
            externalPath: '/job/Hyderabad/Closed-Manager_REQ-001809',
            locationsText: 'Visakhapatnam',
            bulletFields: ['REQ-001809'],
          },
        ],
      });
    }
    if (value.includes('REQ-001807')) {
      return Response.json({
        jobPostingInfo: {
          id: 'REQ-001807',
          title: 'Relationship Manager - Secured Direct South ( AP ,TS & TN )',
          jobReqId: 'REQ-001807',
          location: 'Hyderabad',
          additionalLocations: ['Vijayawada', 'Visakhapatnam', 'Ankapalli'],
          canApply: true,
          timeType: 'Full-Time',
          externalUrl: 'https://saison.wd102.myworkdayjobs.com/Credit_Saison_India/job/Hyderabad/Relationship-Manager---Secured-Direct_REQ-001807',
          jobDescription: '<p>Manage secured loan portfolio, lead customer acquisition, and expand direct retail lending across Visakhapatnam and coastal AP branches.</p>',
        },
      });
    }
    if (value.includes('REQ-001808')) {
      return Response.json({
        jobPostingInfo: {
          id: 'REQ-001808',
          title: 'Branch Manager - Delhi',
          jobReqId: 'REQ-001808',
          location: 'Delhi, India',
          canApply: true,
          timeType: 'Full-Time',
          externalUrl: 'https://saison.wd102.myworkdayjobs.com/Credit_Saison_India/job/Delhi/Branch-Manager_REQ-001808',
          jobDescription: '<p>Manage Delhi branch lending targets and customer service operations.</p>',
        },
      });
    }
    if (value.includes('REQ-001809')) {
      return Response.json({
        jobPostingInfo: {
          id: 'REQ-001809',
          title: 'Closed Manager - Visakhapatnam',
          jobReqId: 'REQ-001809',
          location: 'Visakhapatnam',
          canApply: false,
          timeType: 'Full-Time',
          externalUrl: 'https://saison.wd102.myworkdayjobs.com/Credit_Saison_India/job/Hyderabad/Closed-Manager_REQ-001809',
          jobDescription: '<p>This closed requisition is no longer taking candidate applications for Vizag.</p>',
        },
      });
    }
    throw new Error(`Unexpected URL in test: ${value}`);
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['credit saison india'], 'Credit Saison India');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Relationship Manager - Secured Direct South ( AP ,TS & TN )');
    assert.equal(result.structuredJobs[0].company, 'Credit Saison India');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].category, 'Banking & Finance');
    assert.equal(result.structuredJobs[0].apply_link, 'https://saison.wd102.myworkdayjobs.com/Credit_Saison_India/job/Hyderabad/Relationship-Manager---Secured-Direct_REQ-001807');
    assert.match(result.structuredJobs[0].description, /Visakhapatnam and coastal AP branches/);
  } finally { globalThis.fetch = originalFetch; }
});

test('Varex official Workday facet retains open Visakhapatnam roles only', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const value = String(url);
    assert.match(value, /vareximaging\.wd103\.myworkdayjobs\.com\/wday\/cxs\/vareximaging\/External_Career_Site/);
    if (value.endsWith('/jobs')) {
      assert.deepEqual(JSON.parse(options.body).appliedFacets.locations, ['6dd16ee3ba301001dd775f79921c0000']);
      return Response.json({ jobPostings: [
        { title: 'Accountant', externalPath: '/job/Visakhapatnam/Accountant_R0006108', locationsText: 'Visakhapatnam' },
        { title: 'Closed Role', externalPath: '/job/Visakhapatnam/Closed-Role_R0006109', locationsText: 'Visakhapatnam' },
        { title: 'Other City', externalPath: '/job/Pune/Other-City_R0006110', locationsText: 'Pune' },
      ] });
    }
    const closed = value.includes('Closed-Role');
    const path = closed ? '/job/Visakhapatnam/Closed-Role_R0006109' : '/job/Visakhapatnam/Accountant_R0006108';
    return Response.json({ jobPostingInfo: {
      title: closed ? 'Closed Role' : 'Accountant', jobReqId: closed ? 'R0006109' : 'R0006108',
      location: 'Visakhapatnam', country: { descriptor: 'India' }, posted: true, canApply: !closed,
      timeType: 'Full time',
      jobDescription: '<p>Manage accounting operations, reconcile records, document compliance procedures, and collaborate with manufacturing teams in Visakhapatnam.</p>',
      externalUrl: `https://vareximaging.wd103.myworkdayjobs.com/External_Career_Site${path}`,
    } });
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['varex imaging manufacturing india pvt. ltd.'], 'Varex Imaging Manufacturing India Pvt. Ltd.');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Accountant');
    assert.equal(result.structuredJobs[0].apply_link, 'https://vareximaging.wd103.myworkdayjobs.com/External_Career_Site/job/Visakhapatnam/Accountant_R0006108');
  } finally { globalThis.fetch = originalFetch; }
});

test('Verified city-filtered URLs survive canonicalization', () => {
  for (const [name, url] of Object.entries(VERIFIED_VIZAG_PORTALS)) {
    assert.equal(resolveCanonicalCareerPortalUrl(url, name), url);
  }
});

test('Schema-based verified portals retain only current Vizag postings', async () => {
  const originalFetch = globalThis.fetch;
  const links = ['/global/en/job/current-in-vizag-jid-1', '/global/en/job/expired-in-vizag-jid-2', '/global/en/job/current-in-pune-jid-3'];
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value === VERIFIED_VIZAG_PORTALS.accor) {
      return new Response(links.map((link) => `<a href="${link}">Role</a>`).join(''));
    }
    const expired = value.includes('jid-2');
    const pune = value.includes('jid-3');
    return new Response(`<script type="application/ld+json">${JSON.stringify({
      '@type': 'JobPosting',
      title: expired ? 'Expired role' : pune ? 'Pune role' : 'Current Vizag role',
      description: '<p>A detailed official vacancy description with responsibilities and qualifications.</p>',
      validThrough: expired ? '2000-01-01' : '2999-01-01',
      jobLocation: { address: { addressLocality: pune ? 'Pune' : 'Visakhapatnam' } },
    })}</script>`);
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.accor, 'Accor');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Current Vizag role');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam');
  } finally { globalThis.fetch = originalFetch; }
});

test('XTGlobal embedded Zoho Recruit jobs extract Vizag roles with direct links', async () => {
  const originalFetch = globalThis.fetch;
  const mockHtml = `<input type="hidden" value="[{&#34;Remote_Job&#34;:false,&#34;Posting_Title&#34;:&#34;Software Test Lead&#34;,&#34;Is_Locked&#34;:false,&#34;City&#34;:&#34;Hyderabad / Vizag&#34;,&#34;Job_Description&#34;:&#34;Software Test Lead in Visakhapatnam office with experience in testing. Full responsibilities and qualifications.&#34;,&#34;id&#34;:&#34;172414000004465027&#34;,&#34;Publish&#34;:true},{&#34;Remote_Job&#34;:false,&#34;Posting_Title&#34;:&#34;Dallas Developer&#34;,&#34;Is_Locked&#34;:false,&#34;City&#34;:&#34;Dallas&#34;,&#34;Job_Description&#34;:&#34;Dallas Texas role only with no India connection.&#34;,&#34;id&#34;:&#34;172414000009999999&#34;,&#34;Publish&#34;:true}]">`;
  globalThis.fetch = async (url) => {
    if (String(url) === VERIFIED_VIZAG_PORTALS.xtglobal) {
      return new Response(mockHtml, { status: 200 });
    }
    return new Response('', { status: 404 });
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.xtglobal, 'XTGlobal');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Software Test Lead');
    assert.equal(result.structuredJobs[0].apply_link, 'https://xtglobal.zohorecruit.in/jobs/Careers/172414000004465027');
    assert.match(result.structuredJobs[0].description, /Software Test Lead in Visakhapatnam/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Sails Software official Zwayam API extracts active Vizag jobs and rejects closed roles', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const urlStr = String(url);
    if (urlStr.includes('jobs/search')) {
      return new Response(JSON.stringify({
        data: {
          data: [
            { _source: { jobTitle: 'Junior AI Software Engineer', location: 'Visakhapatnam, Andhra Pradesh, India', jobUrl: 'junior-ai-software-engineer-vizag' } },
            { _source: { jobTitle: 'Closed Engineer', location: 'Visakhapatnam, Andhra Pradesh, India', jobUrl: 'closed-engineer-vizag' } },
            { _source: { jobTitle: 'US Platform Engineer', location: 'St. Louis, Missouri, United States', jobUrl: 'us-platform-engineer' } },
          ],
        },
      }), { status: 200 });
    }
    if (urlStr.includes('jobs/careersite')) {
      const body = JSON.parse(options?.body || '{}');
      if (body.jobUrl === 'junior-ai-software-engineer-vizag') {
        return new Response(JSON.stringify({
          jobTitle: 'Junior AI Software Engineer',
          location: 'Visakhapatnam, Andhra Pradesh, India',
          longDescription: '<p>Junior AI Software Engineer role in Visakhapatnam with key requirements and responsibilities.</p>',
          minJobSalary: 500000,
          maxJobSalary: 1000000,
        }), { status: 200 });
      }
      return new Response(JSON.stringify({ message: 'This job is no longer accepting applications.' }), { status: 404 });
    }
    return new Response('', { status: 404 });
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['sails software'], 'Sails Software');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Junior AI Software Engineer');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].apply_link, 'https://careers.sailssoftware.com/sailssoftware/jobview/junior-ai-software-engineer-vizag');
    assert.match(result.structuredJobs[0].description, /Junior AI Software Engineer role in Visakhapatnam/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Miracle official listing extracts Miracle Heights jobs and rejects its non-Vizag campus', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value === VERIFIED_VIZAG_PORTALS['miracle software systems']) {
      return new Response([
        '<a href="open-positions/open-positions-sub?jobId=MSSJ1001">Vizag role</a>',
        '<a href="open-positions/open-positions-sub?jobId=MSSJ1002">Other campus role</a>',
      ].join(''));
    }
    const vizag = value.includes('MSSJ1001');
    return new Response(`<script type="application/ld+json">${JSON.stringify({
      '@type': 'JobTitle',
      ID: vizag ? 'MSSJ1001' : 'MSSJ1002',
      title: vizag ? 'GCP Data &amp; Cloud Engineer' : 'Technical Program Manager',
      experience: '8-12 years',
      location: vizag ? 'India-Miracle Heights' : 'India-Miracle City',
      description: '<p>Detailed official responsibilities, qualifications, technical skills, and delivery expectations for this current vacancy.</p>',
    })}</script>`);
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['miracle software systems'], 'Miracle Software Systems');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'GCP Data & Cloud Engineer');
    assert.equal(result.structuredJobs[0].location, 'Miracle Heights, Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].apply_link, 'https://careers.miraclesoft.com/open-positions/open-positions-sub?jobId=MSSJ1001');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Innocito server-rendered records retain Vizag jobs and reject Hyderabad jobs', () => {
  const payload = `route data ${JSON.stringify({ jobs: [
    { title: 'Sr Python Developer', location: 'Vizag', type: 'Full Time', experience: '3-8 years', requiredSkill: 'Python, Django/Flask', jobNumber: 'ATCI-5104579-S1889366', description: 'Build scalable Python APIs and backend applications with cloud platforms, databases, performance optimization, and cross-functional delivery.' },
    { title: 'Java Fullstack Developer', location: 'Hyderabad', type: 'Full Time', experience: '1-8 years', requiredSkill: 'Java', jobNumber: 'ATCI-5104579-S1889364', description: 'Build scalable Java applications with Spring Boot, APIs, databases, and modern deployment practices for enterprise customers.' },
  ] })}`;
  const html = `<script>self.__next_f.push([1,${JSON.stringify(payload)}])</script>`;
  const jobs = parseInnocitoVizagJobs(html, VERIFIED_VIZAG_PORTALS.innocito, 'Innocito');
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].title, 'Sr Python Developer');
  assert.equal(jobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
  assert.equal(jobs[0].apply_link, 'https://innocito.com/careers');
  assert.deepEqual(jobs[0].skills, ['Python, Django/Flask']);
});

test('Paytm official Lever feed retains only its Vizag posting with a direct link', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.equal(String(url), 'https://api.lever.co/v0/postings/paytm?mode=json');
    const posting = (id, location) => ({
      id,
      text: location.startsWith('Vizag') ? 'Area Collection Manager' : 'Other City Manager',
      categories: { location, commitment: 'Full-time Employment', team: 'Collections' },
      workplaceType: 'onsite',
      hostedUrl: `https://jobs.lever.co/paytm/${id}`,
      descriptionPlain: 'Detailed official responsibilities, required experience, collection strategy, leadership expectations, and candidate qualifications for this current role.',
    });
    return Response.json([
      posting('7c317d05-b1ff-443f-975a-5b96e2728ac5', 'Vizag, Andhra Pradesh'),
      posting('1c317d05-b1ff-443f-975a-5b96e2728ac6', 'Hyderabad, Telangana'),
    ]);
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.paytm, 'Paytm');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Area Collection Manager');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].apply_link, 'https://jobs.lever.co/paytm/7c317d05-b1ff-443f-975a-5b96e2728ac5');
  } finally { globalThis.fetch = originalFetch; }
});

test('Radisson official SmartRecruiters feed validates employer and exact city', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes('/postings?q=')) {
      return Response.json({ content: [
        { id: '744000146178529', name: 'Sales Manager', location: { city: 'Visakhapatnam' } },
        { id: '744000146178530', name: 'Other City Manager', location: { city: 'Hyderabad' } },
      ] });
    }
    return Response.json({
      id: '744000146178529', name: 'Sales Manager',
      company: { identifier: 'RHG' },
      location: { city: 'Visakhapatnam', fullLocation: 'Visakhapatnam, AP, India' },
      postingUrl: 'https://jobs.smartrecruiters.com/RHG/744000146178529-sales-manager',
      jobAd: { sections: { jobDescription: { text: '<p>Lead hotel sales strategy, client relationships, revenue growth, market planning, and commercial team performance in Visakhapatnam.</p>' } } },
    });
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['radisson hotel group'], 'Radisson Hotel Group');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Sales Manager');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, AP, India');
    assert.equal(result.structuredJobs[0].apply_link, 'https://jobs.smartrecruiters.com/RHG/744000146178529-sales-manager');
  } finally { globalThis.fetch = originalFetch; }
});

test('Dr Reddy official SmartRecruiters feed keeps only employer-owned Vizag postings', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes('/postings?q=')) return Response.json({ content: [
      { id: '744000159366529', location: { city: 'Visakhapatnam', country: 'in' } },
      { id: '744000159366530', location: { city: 'Hyderabad', country: 'in' } },
      { id: '744000159366531', location: { city: 'Visakhapatnam', country: 'in' } },
    ] });
    if (value.endsWith('/744000159366531')) return Response.json({
      id: '744000159366531', name: 'Foreign Employer Role',
      company: { identifier: 'OtherCompany' }, location: { city: 'Visakhapatnam', country: 'in' },
    });
    return Response.json({
      id: '744000159366529', name: 'Team Leader - QA',
      company: { identifier: 'DrReddysLaboratoriesLimited' },
      location: { city: 'Visakhapatnam', country: 'in' },
      postingUrl: 'https://jobs.smartrecruiters.com/DrReddysLaboratoriesLimited/744000159366529-team-leader-qa',
      jobAd: { sections: { jobDescription: { text: '<p>Lead quality assurance operations, continuous improvement, compliance reviews, and cross-functional teams at the Visakhapatnam facility.</p>' } } },
    });
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS["dr. reddy's laboratories"], "Dr. Reddy's Laboratories");
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Team Leader - QA');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].apply_link, 'https://jobs.smartrecruiters.com/DrReddysLaboratoriesLimited/744000159366529-team-leader-qa');
  } finally { globalThis.fetch = originalFetch; }
});

test('MEDFAR SmartRecruiters feed validates exact city, employer and description', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    assert.match(value, /api\.smartrecruiters\.com\/v1\/companies\/Medfar\/postings/);
    if (value.includes('/postings?q=')) return Response.json({ content: [
      { id: '744000157989454', location: { city: 'Visakhapatnam', country: 'in' } },
      { id: '744000157988585', location: { city: 'Visakhapatnam', country: 'in' } },
      { id: '744000157989455', location: { city: 'Montreal', country: 'ca' } },
      { id: '744000157989456', location: { city: 'Visakhapatnam', country: 'in' } },
    ] });
    const id = value.split('/').pop();
    return Response.json({
      id, name: id === '744000157989454' ? 'Assistant Manager-Coding and Process Excellence' : 'Software Engineer',
      company: { identifier: id === '744000157989456' ? 'OtherCompany' : 'Medfar' },
      location: { city: 'Visakhapatnam', country: 'in' },
      postingUrl: `https://jobs.smartrecruiters.com/Medfar/${id}-sample-role`,
      jobAd: { sections: { jobDescription: { text: '<p>Build and improve clinical software, coordinate with healthcare teams, solve customer problems, and document robust delivery practices in Visakhapatnam.</p>' } } },
    });
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.medfar, 'MEDFAR');
    assert.equal(result.count, 2);
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].apply_link, 'https://jobs.smartrecruiters.com/Medfar/744000157989454-sample-role');
  } finally { globalThis.fetch = originalFetch; }
});

test('Rotork official SmartRecruiters feed keeps its active Visakhapatnam role', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    assert.match(value, /api\.smartrecruiters\.com\/v1\/companies\/Rotork1\/postings/);
    if (value.includes('/postings?q=')) return Response.json({ content: [
      { id: '744000149534300', location: { city: 'Visakhapatnam', country: 'in' } },
      { id: '744000149534301', location: { city: 'Pune', country: 'in' } },
    ] });
    return Response.json({
      id: '744000149534300', name: 'Service Sales Engineer', company: { identifier: 'Rotork1' },
      location: { city: 'Visakhapatnam', country: 'in' },
      postingUrl: 'https://jobs.smartrecruiters.com/Rotork1/744000149534300-service-sales-engineer',
      jobAd: { sections: { jobDescription: { text: '<p>Develop service sales opportunities across Andhra Pradesh, build customer relationships, manage forecasts, and coordinate engineering support from Visakhapatnam.</p>' } } },
    });
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.rotork, 'Rotork');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Service Sales Engineer');
    assert.equal(result.structuredJobs[0].apply_link, 'https://jobs.smartrecruiters.com/Rotork1/744000149534300-service-sales-engineer');
  } finally { globalThis.fetch = originalFetch; }
});

test('Inventrax official hiring feed rejects passed deadlines and other cities', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes('?q=')) return new Response('<a href="/hiring/6" class="job-card">SQL</a><a href="/hiring/7" class="job-card">Old</a><a href="/hiring/8" class="job-card">Other</a>');
    const id = value.split('/').pop();
    return new Response(`<h1>${id === '6' ? 'DATABASE DEVELOPER' : 'Other Role'}</h1><i data-lucide="map-pin"></i> ${id === '8' ? 'Hyderabad' : 'Vishakapatnam'}<!-- About Role --><div class="prose rich-content">Design PostgreSQL databases, improve query performance, coordinate with developers and document reliable delivery practices in Visakhapatnam.</div><!-- Sidebar --><a href="/hiring/${id}/apply">Apply Now</a>${id === '7' ? 'Deadline passed' : ''}`);
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.inventrax, 'Inventrax');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'DATABASE DEVELOPER');
    assert.equal(result.structuredJobs[0].apply_link, 'https://pms.inventrax.com/hiring/6/apply');
  } finally { globalThis.fetch = originalFetch; }
});

test('SRI Tech Solutions official feed extracts Visakhapatnam jobs and rejects non-Vizag roles', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    if (value.includes('/job-openings/')) {
      return new Response('<a href="https://sritechsolutions.com/jobs/hiring-fresher-video-editor-in-vizag/">Job 1</a><a href="https://sritechsolutions.com/jobs/immediate-hiring-for-bench-sales-recruiter-in-hyderabad/">Job 2</a>');
    }
    const isVizag = value.includes('-in-vizag');
    return new Response(`<h1>${isVizag ? 'Hiring Fresher Video Editor in Vizag – Apply Now' : 'Immediate Hiring for Bench Sales Recruiter in Hyderabad | Apply Now'}</h1><div class="entry-content">Join our dynamic team in ${isVizag ? 'Visakhapatnam' : 'Hyderabad'}. Candidates must have proven skills, strong communication, and deliver high quality work.</div>`);
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['sri tech solutions inc.'], 'SRI Tech Solutions Inc.');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Hiring Fresher Video Editor in Vizag');
    assert.equal(result.structuredJobs[0].apply_link, 'https://sritechsolutions.com/jobs/hiring-fresher-video-editor-in-vizag/');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
  } finally { globalThis.fetch = originalFetch; }
});

test('Amazon city feed requires Visakhapatnam in a posting location', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /search\.json/);
    const job = (title, city, id) => ({
      title, job_path: `/en/jobs/${id}/role`,
      description: '<p>Detailed responsibilities, required experience, technical skills, and qualifications for this official Amazon vacancy.</p>',
      locations: [JSON.stringify({ city, normalizedLocation: `${city}, India` })],
    });
    return Response.json({ jobs: [job('Vizag role', 'Visakhapatnam', 1), job('Other role', 'Hyderabad', 2)] });
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.amazon, 'Amazon');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Vizag role');
    assert.equal(result.structuredJobs[0].apply_link, 'https://www.amazon.jobs/en/jobs/1/role');
  } finally { globalThis.fetch = originalFetch; }
});

test('Conduent embedded results exclude other cities and retain job apply links', () => {
  const rows = [
    { title: 'Associate', city: 'Visakhapatnam', location: 'Visakhapatnam, India', jobId: '123', descriptionTeaser: 'Customer support with "quoted" text and {braces}.' },
    { title: 'Associate', city: 'Bangalore', jobId: '124' },
  ];
  const result = parseConduentSearchJobs(`script = {"eagerLoadRefineSearch":${JSON.stringify({ data: { jobs: rows } })},"other":{}};`);
  assert.equal(result.length, 1);
  assert.equal(result[0].apply_link, 'https://careers.conduent.com/us/en/job/123/Associate');
  assert.equal(result[0].description, rows[0].descriptionTeaser);
  assert.deepEqual(parseConduentSearchJobs('invalid HTML'), []);
});

test('Company career publication requires explicit Vizag evidence', async () => {
  for (const location of ['', 'India', 'Andhra Pradesh', 'Remote', 'Chennai', 'London']) {
    let writes = 0;
    await assert.rejects(publishSingleCompanyJob({
      company: { name: 'Example', careersUrl: 'https://example.com/careers' },
      job: { title: 'Developer', company: 'Example', location, apply_link: 'https://example.com/job/1' },
      services: { createAdminJob: async () => { writes += 1; } },
    }), /Cannot publish company job/);
    assert.equal(writes, 0);
  }
});

test('Company Career Fetch: URL & Title Key Normalization', async (t) => {
  await t.test('normalizes URLs by trimming and stripping trailing slashes', () => {
    assert.equal(
      normalizeUrlForCompare('https://www.fluentgrid.com/careers///'),
      'https://www.fluentgrid.com/careers'
    );
    assert.equal(normalizeUrlForCompare(''), '');
  });

  await t.test('builds normalized company::title keys', () => {
    assert.equal(
      normalizeCompanyTitleKey('Fluentgrid Limited', 'Senior Java Developer (Vizag)'),
      'fluentgrid limited::senior java developer vizag'
    );
    assert.equal(normalizeCompanyTitleKey('', 'Java Developer'), '');
  });

  await t.test('resolves apply_link with fallback to careersUrl', () => {
    assert.equal(
      resolveCompanyJobApplyLink({ apply_link: 'null' }, 'https://wns.com/careers'),
      'https://wns.com/careers'
    );
    assert.equal(
      resolveCompanyJobApplyLink(
        { apply_link: 'https://wns.com/careers/job-123' },
        'https://wns.com/careers'
      ),
      'https://wns.com/careers/job-123'
    );
  });
});

test('Company Career Fetch: Smart Deduplication for Shared Hub Careers URL', async (t) => {
  const careersUrl = 'https://www.fluentgrid.com/careers/';
  const existingIndex = buildCompanyExistingJobIndex([
    {
      slug: 'existing-role-fluentgrid',
      company: 'Fluentgrid',
      title: 'Existing Role',
      apply_link: 'https://www.fluentgrid.com/careers',
    },
    {
      slug: 'distinct-link-role-fluentgrid',
      company: 'Fluentgrid',
      title: 'Distinct Link Role',
      apply_link: 'https://www.fluentgrid.com/careers/job-999',
    },
  ]);

  await t.test('allows a new role even if its apply_link is the shared company careersUrl', () => {
    const res = shouldSkipCompanyCareerJob(
      {
        title: 'New Angular Developer',
        company: 'Fluentgrid',
        location: 'Visakhapatnam',
        apply_link: 'https://www.fluentgrid.com/careers',
      },
      careersUrl,
      existingIndex
    );
    assert.equal(res.skip, false);
  });

  await t.test('skips a role when the same company + title is already published', () => {
    const res = shouldSkipCompanyCareerJob(
      {
        title: 'Existing Role',
        company: 'Fluentgrid',
        location: 'Visakhapatnam',
        apply_link: 'https://www.fluentgrid.com/careers',
      },
      careersUrl,
      existingIndex
    );
    assert.equal(res.skip, true);
    assert.match(res.reason, /role already published/i);
  });

  await t.test('skips a role when a distinct per-job apply_link is already in database', () => {
    const res = shouldSkipCompanyCareerJob(
      {
        title: 'Renamed Role Same Link',
        company: 'Fluentgrid',
        location: 'Visakhapatnam',
        apply_link: 'https://www.fluentgrid.com/careers/job-999/',
      },
      careersUrl,
      existingIndex
    );
    assert.equal(res.skip, true);
    assert.match(res.reason, /apply link already in database/i);
  });
});

test('Company Career Fetch: End-to-End Single-Company Pipeline Orchestration', async (t) => {
  await t.test('fetches Vizag roles, refines with Gemini SEO, skips duplicates, and publishes', async () => {
    const progressEvents = [];
    const seoCalls = [];
    const publishCalls = [];

    const mockServices = {
      fetchCompanyCareerJobs: async (_token, comp) => {
        assert.equal(comp.name, 'Miracle Software Systems');
        assert.equal(comp.careersUrl, 'https://www.miraclesoft.com/careers');
        return {
          ok: true,
          company: comp.name,
          careers_url: comp.careersUrl,
          scrape_source: 'firecrawl',
          scraped_chars: 14200,
          count: 3,
          jobs: [
            {
              title: 'Full Stack Engineer',
              company: 'Miracle Software Systems',
              location: 'Visakhapatnam',
              category: 'IT & Software',
              job_type: 'Full-time',
              apply_link: 'https://www.miraclesoft.com/careers',
              description: 'Build enterprise cloud apps in Visakhapatnam campus.',
            },
            {
              title: 'DevOps Specialist',
              company: 'Miracle Software Systems',
              location: 'Visakhapatnam',
              category: 'IT & Software',
              job_type: 'Full-time',
              apply_link: 'https://www.miraclesoft.com/careers',
              description: 'Manage Kubernetes clusters in Bhogapuram/Munjeru campus.',
            },
            {
              title: 'Already Published Role',
              company: 'Miracle Software Systems',
              location: 'Visakhapatnam',
              category: 'IT & Software',
              job_type: 'Full-time',
              apply_link: 'https://www.miraclesoft.com/careers',
              description: 'Already exists in DB.',
            },
          ],
        };
      },
      seoOptimizeExternalJob: async (_token, job) => {
        seoCalls.push(job.title);
        const slugBase = job.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        return {
          ok: true,
          gemini_model: 'gemini-2.5-flash',
          runtime_ms: 850,
          seo_profile: 'jobPosting_v1',
          job: {
            ...job,
            slug: `${slugBase}-miracle-vizag`,
            short_description: `SEO refined summary for ${job.title} in Visakhapatnam.`,
            description: `Detailed SEO refined job description for ${job.title} at Miracle Software Systems in Visakhapatnam.`,
            responsibilities: ['Develop scalable services', 'Collaborate with Vizag engineering team'],
            eligibility: ['B.Tech / M.C.A', 'Strong problem solving skills'],
            skills: ['JavaScript', 'Cloud', 'CI/CD'],
          },
        };
      },
      createAdminJob: async (job, status) => {
        publishCalls.push({ title: job.title, status, slug: job.slug });
        return {
          ...job,
          id: `job-${publishCalls.length}`,
          status,
        };
      },
    };

    const existingJobs = [
      {
        id: 'existing-1',
        slug: 'already-published-role-miracle',
        company: 'Miracle Software Systems',
        title: 'Already Published Role',
        apply_link: 'https://www.miraclesoft.com/careers',
      },
    ];

    const { report, publishedJobs } = await runSingleCompanyCareerPipeline({
      company: {
        name: 'Miracle Software Systems',
        careersUrl: 'https://www.miraclesoft.com/careers',
        category: 'IT & Software',
        location: 'Visakhapatnam',
      },
      accessToken: 'mock.jwt.token',
      existingJobs,
      seoGapMs: 0,
      onProgress: (ev) => progressEvents.push(ev.phase),
      services: mockServices,
    });

    assert.equal(report.stats.fetched, 3);
    assert.equal(report.stats.queued, 2);
    assert.equal(report.stats.seoOk, 2);
    assert.equal(report.stats.published, 2);
    assert.equal(report.stats.skipped, 1);
    assert.equal(publishedJobs.length, 2);
    assert.deepEqual(seoCalls, ['Full Stack Engineer', 'DevOps Specialist']);
    assert.equal(publishCalls.length, 2);
    assert.equal(publishCalls[0].status, 'published');

    // Verify published jobs qualify as Verified Direct Company postings
    for (const pub of publishedJobs) {
      assert.equal(pub.source_name, 'Direct Company Website');
      assert.equal(isCompanyCareerPosting(pub), true);
    }

    assert.ok(progressEvents.includes('fetching'));
    assert.ok(progressEvents.includes('seo'));
    assert.ok(progressEvents.includes('publishing'));
    assert.equal(progressEvents.at(-1), 'done');
  });

  await t.test('handles 0 Vizag roles found cleanly', async () => {
    const { report, publishedJobs } = await runSingleCompanyCareerPipeline({
      company: {
        name: 'Tech Mahindra',
        careersUrl: 'https://careers.techmahindra.com',
      },
      accessToken: 'mock.jwt.token',
      existingJobs: [],
      seoGapMs: 0,
      services: {
        fetchCompanyCareerJobs: async () => ({
          ok: true,
          scrape_source: 'firecrawl',
          scraped_chars: 5000,
          jobs: [],
        }),
      },
    });

    assert.equal(report.stats.fetched, 0);
    assert.equal(report.stats.published, 0);
    assert.equal(publishedJobs.length, 0);
  });
});

test('Company Career Fetch: Modular Approval Steps (Pre-Optimize & Post-Optimize)', async (t) => {
  const company = {
    name: 'Pfizer',
    careersUrl: 'https://pfizer.wd1.myworkdayjobs.com/PfizerCareers',
    category: 'Healthcare',
  };

  const existingJobs = [
    {
      id: 'existing-pfizer-1',
      title: 'Old Published Role',
      company: 'Pfizer',
      apply_link: 'https://pfizer.wd1.myworkdayjobs.com/PfizerCareers/job/1',
      slug: 'old-published-role-pfizer',
    },
  ];

  await t.test('fetchAndClassifyCompanyJobs flags duplicates and marks new roles for SEO', async () => {
    const mockServices = {
      fetchCompanyCareerJobs: async () => ({
        ok: true,
        scrape_source: 'workday_cxs',
        scraped_chars: 12000,
        jobs: [
          {
            title: 'Team Leader',
            company: 'Pfizer',
            location: 'Visakhapatnam',
            apply_link: 'https://pfizer.wd1.myworkdayjobs.com/PfizerCareers/job/Team-Leader_4960223',
            description: 'Lead manufacturing shift operations in Vizag.',
          },
          {
            title: 'Old Published Role',
            company: 'Pfizer',
            location: 'Visakhapatnam',
            apply_link: 'https://pfizer.wd1.myworkdayjobs.com/PfizerCareers/job/1',
            description: 'Already exists.',
          },
        ],
      }),
    };

    const res = await fetchAndClassifyCompanyJobs({
      company,
      accessToken: 'test-token',
      existingJobs,
      services: mockServices,
    });

    assert.equal(res.companyName, 'Pfizer');
    assert.equal(res.scrapeSource, 'workday_cxs');
    assert.equal(res.jobs.length, 2);

    const teamLeader = res.jobs.find((j) => j.title === 'Team Leader');
    assert.ok(teamLeader);
    assert.equal(teamLeader.isDuplicate, false);
    assert.equal(teamLeader.selectedForSeo, true);

    const oldRole = res.jobs.find((j) => j.title === 'Old Published Role');
    assert.ok(oldRole);
    assert.equal(oldRole.isDuplicate, true);
    assert.equal(oldRole.selectedForSeo, false);
    assert.match(oldRole.duplicateReason, /already published/i);
  });

  await t.test('optimizeSingleCompanyJob produces SEO refined fields', async () => {
    const rawJob = {
      title: 'Team Leader',
      company: 'Pfizer',
      location: 'Visakhapatnam',
      apply_link: 'https://pfizer.wd1.myworkdayjobs.com/PfizerCareers/job/Team-Leader_4960223',
      description: 'Raw description.',
    };

    const mockServices = {
      seoOptimizeExternalJob: async (_token, j) => ({
        ok: true,
        job: {
          ...j,
          slug: 'team-leader-pfizer-vizag',
          short_description: 'Join Pfizer in Visakhapatnam as Team Leader.',
          description: 'Refined SEO description for Team Leader at Pfizer Vizag.',
          responsibilities: ['Oversee batch manufacturing'],
          skills: ['cGMP', 'Quality Compliance'],
        },
      }),
    };

    const optimized = await optimizeSingleCompanyJob({
      job: rawJob,
      company,
      accessToken: 'test-token',
      services: mockServices,
    });

    assert.equal(optimized.title, 'Team Leader');
    assert.equal(optimized.slug, 'team-leader-pfizer-vizag');
    assert.equal(optimized.seo_optimized, true);
    assert.equal(optimized.source_name, 'Direct Company Website');
    assert.ok(optimized.responsibilities.includes('Oversee batch manufacturing'));
  });

  await t.test('publishSingleCompanyJob inserts to DB and updates existing index', async () => {
    const existingIndex = buildCompanyExistingJobIndex([]);
    const jobToPublish = {
      title: 'Team Leader',
      company: 'Pfizer',
      location: 'Visakhapatnam',
      slug: 'team-leader-pfizer-vizag',
      apply_link: 'https://pfizer.wd1.myworkdayjobs.com/PfizerCareers/job/Team-Leader_4960223',
    };

    let publishCalled = false;
    const mockServices = {
      createAdminJob: async (job, status) => {
        publishCalled = true;
        assert.equal(status, 'published');
        return { ...job, id: 'job-pfizer-1', status };
      },
    };

    const published = await publishSingleCompanyJob({
      job: jobToPublish,
      company,
      existingIndex,
      services: mockServices,
    });

    assert.equal(publishCalled, true);
    assert.equal(published.id, 'job-pfizer-1');
    assert.ok(existingIndex.slugs.has('team-leader-pfizer-vizag'));
    assert.ok(existingIndex.companyTitleKeys.has('pfizer::team leader'));
  });
});

test('Company Career Fetch: Strict Vizag Location Filtering & Cross-Source Deduplication', async (t) => {
  await t.test('cleanCompanyForDedupe removes legal suffixes and noise', () => {
    assert.equal(cleanCompanyForDedupe('Fluentgrid Limited'), 'fluentgrid');
    assert.equal(cleanCompanyForDedupe('Miracle Software Systems Inc.'), 'miracle software');
    assert.equal(cleanCompanyForDedupe('Patra India BPO Services Pvt Ltd'), 'patra india bpo');
  });

  await t.test('cleanTitleForDedupe strips location tags from job titles', () => {
    assert.equal(cleanTitleForDedupe('Senior Java Developer (Vizag)'), 'senior java developer');
    assert.equal(cleanTitleForDedupe('Full Stack Engineer - Visakhapatnam'), 'full stack engineer');
    assert.equal(cleanTitleForDedupe('Data Analyst [Vizag / VSP]'), 'data analyst');
  });

  await t.test('isVizagEligibleJobLocation correctly accepts Vizag and rejects other metros', () => {
    assert.equal(isVizagEligibleJobLocation('Visakhapatnam, Andhra Pradesh'), true);
    assert.equal(isVizagEligibleJobLocation('Rushikonda IT SEZ, Vizag'), true);
    assert.equal(isVizagEligibleJobLocation('Duvvada VSEZ'), true);
    assert.equal(isVizagEligibleJobLocation('Remote - Open to Vizag'), true);

    // Reject non-Vizag metros
    assert.equal(isVizagEligibleJobLocation('Bengaluru, Karnataka'), false);
    assert.equal(isVizagEligibleJobLocation('Hyderabad, Telangana'), false);
    assert.equal(isVizagEligibleJobLocation('Pune, Maharashtra'), false);
    assert.equal(isVizagEligibleJobLocation('Chennai, Tamil Nadu'), false);
    assert.equal(isVizagEligibleJobLocation('Noida, Uttar Pradesh'), false);
  });

  await t.test('strips tracking query params from apply links', () => {
    assert.equal(
      normalizeUrlForCompare('https://fluentgrid.com/careers/job-123?utm_source=linkedin&utm_medium=post'),
      'https://fluentgrid.com/careers/job-123'
    );
    assert.equal(
      normalizeUrlForCompare('https://fluentgrid.com/careers/job-123/?ref=indeed&fbclid=abc123xyz'),
      'https://fluentgrid.com/careers/job-123'
    );
  });

  await t.test('shouldSkipCompanyCareerJob rejects jobs located in other cities', () => {
    const existingIndex = buildCompanyExistingJobIndex([]);
    const res = shouldSkipCompanyCareerJob(
      {
        title: 'Backend Engineer',
        company: 'Fluentgrid',
        location: 'Bengaluru, Karnataka',
        apply_link: 'https://fluentgrid.com/careers/job-456',
      },
      'https://fluentgrid.com/careers',
      existingIndex
    );

    assert.equal(res.skip, true);
    assert.match(res.reason, /outside visakhapatnam/i);
  });

  await t.test('cross-source dedupe: detects duplicate when existing job from Naukri has "Limited" in company name', () => {
    // Simulated existing job imported from Naukri with formal company name and city in title
    const existingIndex = buildCompanyExistingJobIndex([
      {
        slug: 'fluentgrid-limited-senior-java-developer-vizag',
        company: 'Fluentgrid Limited',
        title: 'Senior Java Developer (Vizag)',
        apply_link: 'https://www.naukri.com/job-listings-123',
      },
    ]);

    // Incoming job from direct career portal scrape with clean company name and standard title
    const portalJob = {
      title: 'Senior Java Developer',
      company: 'Fluentgrid',
      location: 'Visakhapatnam',
      apply_link: 'https://fluentgrid.com/careers/java-dev',
    };

    const res = shouldSkipCompanyCareerJob(
      portalJob,
      'https://fluentgrid.com/careers',
      existingIndex
    );

    assert.equal(res.skip, true);
    assert.match(res.reason, /role already published/i);
  });
});

test('Company Career Fetch: Canonical Career Portal URL Resolution for Published Companies', async (t) => {
  await t.test('resolves TCS to dedicated India careers portal', () => {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://www.tcs.com/careers', 'Tata Consultancy Services'),
      'https://www.tcs.com/careers/india'
    );
  });

  await t.test('resolves Infosys to direct joblist portal', () => {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://www.infosys.com/careers/', 'Infosys'),
      'https://career.infosys.com/joblist'
    );
  });

  await t.test('resolves Amazon to Visakhapatnam location search portal', () => {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://www.amazon.jobs', 'Amazon'),
      VERIFIED_VIZAG_PORTALS.amazon
    );
  });

  await t.test('resolves Conduent to the verified Vizag search', () => {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://careers.conduent.com/us/en', 'Conduent'),
      'https://careers.conduent.com/us/en/search-results?keywords=Visakhapatnam'
    );
  });

  await t.test('resolves Pfizer to Workday CXS JSON API URL', () => {
    assert.match(
      resolveCanonicalCareerPortalUrl('https://www.pfizer.com/about/careers', 'Pfizer'),
      /myworkdayjobs\.com/
    );
  });

  await t.test('resolves 404/broken URLs to verified active career targets', () => {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://www.acnhealthcare.com/careers', 'ACN Healthcare'),
      'https://www.acnhealthcare.com/Careers.html'
    );
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://arbhasoft.com/careers', 'Arbhasoft'),
      'https://arbhasoft.com/career/'
    );
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://celestinfo.com/careers', 'Celestinfo Software Solutions'),
      'https://celestinfo.com/careers.html'
    );
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://edge3d.in/careers', 'EDGE 3D TECHNOLOGIES Pvt. Ltd.'),
      'https://www.edge3d.io/'
    );
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://urcc.in/careers', 'URC Construction (P) Ltd'),
      'https://www.urcindia.com/'
    );
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://sitarammotors.royalenfield.com', 'SITARAM MOTORS'),
      'https://www.sitarammotors.com/'
    );
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://www.cult.fit/careers', 'cult fit'),
      'https://careers.cult.fit/cult/'
    );
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://homelane.darwinbox.in/careers', 'HomeLane'),
      'https://www.homelane.com/careers'
    );
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://deccanfinechemicals.com/career', 'Deccan Fine Chemicals'),
      'https://www.deccanchemicals.com/'
    );
  });
});

test('Company Career Fetch: Resilient Error Handling (No 502/Unhandled Exceptions)', async (t) => {
  await t.test('fetchAndClassifyCompanyJobs returns message and empty list without throwing when no jobs found', async () => {
    const mockServices = {
      fetchCompanyCareerJobs: async () => ({
        ok: true,
        jobs: [],
        scrape_source: 'direct_portal',
        scraped_chars: 0,
        message: 'No open Visakhapatnam vacancies detected via automated crawl.',
      }),
    };

    const res = await fetchAndClassifyCompanyJobs({
      company: {
        name: 'AU Small Finance Bank',
        careers_url: 'https://www.au.bank.in/careers',
      },
      accessToken: 'test-token',
      services: mockServices,
    });

    assert.equal(res.jobs.length, 0);
    assert.equal(res.companyName, 'AU Small Finance Bank');
    assert.match(res.message, /No open Visakhapatnam vacancies/);
  });
});

test('Company Career Fetch: Comprehensive Duplicate Job Prevention & URL Canonicalization', async (t) => {
  await t.test('extractCanonicalJobPostingId correctly identifies immutable job IDs', () => {
    // SuccessFactors (Brandix, Asian Paints, etc.)
    assert.equal(
      extractCanonicalJobPostingId('https://careers.brandix.com/job/Visakhapatnam-Executive-Cutting-Andh/61595344/'),
      'sf:careers.brandix.com:61595344'
    );
    assert.equal(
      extractCanonicalJobPostingId('https://careers.brandix.com/job/visakhapatnam-executive-cutting-andh/61595344?locale=en_US'),
      'sf:careers.brandix.com:61595344'
    );
    // SmartRecruiters
    assert.equal(
      extractCanonicalJobPostingId('https://jobs.smartrecruiters.com/wnsglobalservices144/744000105344195-associate-operations'),
      'sr:744000105344195'
    );
    // Naukri
    assert.equal(
      extractCanonicalJobPostingId('https://www.naukri.com/job-listings-executive-cutting-visakhapatnam-211126504080'),
      'naukri:211126504080'
    );
    // LinkedIn
    assert.equal(
      extractCanonicalJobPostingId('https://in.linkedin.com/jobs/view/senior-associate-tech-transfers-at-pfizer-4462798105'),
      'li:4462798105'
    );
  });

  await t.test('deduplicates Brandix jobs with trailing slash or locale variations', () => {
    const existingIndex = buildCompanyExistingJobIndex([
      {
        slug: 'executive-cutting-brandix',
        company: 'Brandix',
        title: 'Executive - Cutting',
        apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Cutting-Andh/61595344/',
      },
    ]);

    // Job with lowercase URL and no trailing slash
    const job1 = {
      title: 'Executive - Cutting',
      company: 'Brandix',
      location: 'Visakhapatnam',
      apply_link: 'https://careers.brandix.com/job/visakhapatnam-executive-cutting-andh/61595344',
    };
    const res1 = shouldSkipCompanyCareerJob(job1, 'https://careers.brandix.com/search/?q=&locationsearch=Visakhapatnam', existingIndex);
    assert.equal(res1.skip, true);
    assert.match(res1.reason, /(already published|already in database)/i);

    // Job with tracking/locale query parameter
    const job2 = {
      title: 'Executive - Cutting',
      company: 'Brandix',
      location: 'Visakhapatnam',
      apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Cutting-Andh/61595344/?locale=en_US',
    };
    const res2 = shouldSkipCompanyCareerJob(job2, 'https://careers.brandix.com/search/?q=&locationsearch=Visakhapatnam', existingIndex);
    assert.equal(res2.skip, true);
    assert.match(res2.reason, /(already published|already in database)/i);
  });

  await t.test('deduplicates when incoming apply_link matches existing source_url', () => {
    const existingIndex = buildCompanyExistingJobIndex([
      {
        slug: 'qa-engineer-brandix',
        company: 'Brandix',
        title: 'QA Engineer',
        apply_link: 'https://careers.brandix.com/apply/12345',
        source_url: 'https://careers.brandix.com/job/qa-engineer/12345/',
      },
    ]);

    const incoming = {
      title: 'Quality Assurance Engineer',
      company: 'Brandix',
      location: 'Visakhapatnam',
      apply_link: 'https://careers.brandix.com/job/qa-engineer/12345',
    };
    const res = shouldSkipCompanyCareerJob(incoming, 'https://careers.brandix.com/search', existingIndex);
    assert.equal(res.skip, true);
    assert.match(res.reason, /(already in database|already published)/i);
  });
});

test('Company Career Fetch: 7-Day Cooldown & Cross-Runner Schedule Synchronization', async (t) => {
  await t.test('calculates 7-day cooldown window correctly', () => {
    const cooldownDays = 7;
    const now = Date.now();
    const cooldownMs = cooldownDays * 24 * 60 * 60 * 1000;

    // Company fetched 2 days ago -> must be ON cooldown
    const fetched2DaysAgo = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();
    const isDue2DaysAgo = !fetched2DaysAgo || new Date(fetched2DaysAgo).getTime() < (now - cooldownMs);
    assert.equal(isDue2DaysAgo, false, 'Company fetched 2 days ago should be on cooldown');

    // Company fetched 8 days ago -> must be DUE
    const fetched8DaysAgo = new Date(now - 8 * 24 * 60 * 60 * 1000).toISOString();
    const isDue8DaysAgo = !fetched8DaysAgo || new Date(fetched8DaysAgo).getTime() < (now - cooldownMs);
    assert.equal(isDue8DaysAgo, true, 'Company fetched 8 days ago should be due for fetch');

    // Company never fetched (null) -> must be DUE
    const neverFetched = null;
    const isDueNever = !neverFetched || new Date(neverFetched).getTime() < (now - cooldownMs);
    assert.equal(isDueNever, true, 'Never-fetched company should be due immediately');
  });

  await t.test('enforces deduplication and cooldown skip when all companies recently fetched', () => {
    const companies = [
      { name: 'Brandix', last_fetched_at: new Date().toISOString() },
      { name: 'Concentrix', last_fetched_at: new Date().toISOString() },
    ];
    const cooldownCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const eligible = companies.filter(c => !c.last_fetched_at || new Date(c.last_fetched_at).getTime() < cooldownCutoff);
    assert.equal(eligible.length, 0, 'No companies should be eligible when all are on cooldown');
  });
});

test('Infinite Computer Solutions official BrassRing portal retains exact Visakhapatnam roles and rejects non-Vizag roles', async () => {
  const originalFetch = globalThis.fetch;
  const encodeAttr = (obj) => JSON.stringify(obj)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  globalThis.fetch = async (input, options) => {
    const url = String(input);
    if (url.endsWith('/TGNewUI/Search/Ajax/ProcessSortAndShowMoreJobs')) {
      assert.equal(options?.method, 'POST');
      return Response.json({
        Jobs: {
          Job: [
            { Link: 'https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad?partnerid=26656&siteid=5008&PageType=JobDetails&jobid=60458' },
            { Link: 'https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad?partnerid=26656&siteid=5008&PageType=JobDetails&jobid=60459' },
          ],
        },
      });
    }
    const isVizag = url.includes('jobid=60458');
    const preLoad = {
      Jobdetails: {
        JobDetailQuestions: [
          { VerityZone: 'jobtitle', AnswerValue: isVizag ? 'Senior Network Engineer' : 'Bengaluru Engineer' },
          { VerityZone: 'autoreq', AnswerValue: isVizag ? '53868BR' : '53869BR' },
          { VerityZone: 'reqid', AnswerValue: isVizag ? '60458' : '60459' },
          { VerityZone: 'formtext4', AnswerValue: isVizag ? 'Visakhapatnam ' : 'Bengaluru' },
          { VerityZone: 'formtext8', AnswerValue: 'Infinite Computer Solutions (India) Limited' },
          { VerityZone: 'formtext11', AnswerValue: 'Network Routing Protocols (OSPF, BGP, EIGRP, RIP)' },
          { VerityZone: 'jobdescription', AnswerValue: '<p>Configure Juniper and Cisco routing/switching, Palo Alto firewalls, and SDWAN deployments for enterprise clients in Visakhapatnam.</p>' },
        ],
      },
    };
    return new Response(`<input type="hidden" id="preLoadJSON" value="${encodeAttr(preLoad)}" />`);
  };
  try {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://www.infinitecomputersolutions.com/careers', 'Infinite Computer Solutions'),
      VERIFIED_VIZAG_PORTALS['infinite computer solutions'],
    );
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['infinite computer solutions'], 'Infinite Computer Solutions');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Senior Network Engineer');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].apply_link, 'https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad?partnerid=26656&siteid=5008&PageType=JobDetails&jobid=60458');
    assert.match(result.structuredJobs[0].description, /Juniper and Cisco routing/);
  } finally { globalThis.fetch = originalFetch; }
});

test('PBL Transport Corporation Zoho Recruit portal retains exact Visakhapatnam roles and excludes non-Vizag roles', async () => {
  const originalFetch = globalThis.fetch;
  const escapeJsSingle = (s) => JSON.stringify(s).replace(/\\"/g, '\\x22').replace(/'/g, "\\'");
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url === 'https://jobs.pbltransport.co.in/jobs/Careers') {
      const categories = [{ id: '1', name: 'Operations' }];
      const listings = [
        { id: '80871000000355005', Posting_Title: 'HR - Recruiter', City: 'Visakhapatnam', Country: 'India', Publish: true, Is_Locked: false },
        { id: '80871000005148068', Posting_Title: 'Logistics Executive (Chennai)', City: 'Chennai', Country: 'India', Publish: true, Is_Locked: false },
        { id: '80871000006757206', Posting_Title: 'Operations Executive', City: 'Anakapalle', Country: 'India', Publish: true, Is_Locked: false },
      ];
      const enc = (v) => JSON.stringify(v).replaceAll('"', '&#34;');
      return new Response(`<input type="hidden" value="${enc(categories)}"><input type="hidden" value="${enc(listings)}">`);
    }
    assert.equal(url, 'https://jobs.pbltransport.co.in/jobs/Careers/80871000000355005');
    const detailRecords = [{
      id: '80871000000355005',
      Posting_Title: 'HR - Recruiter',
      City: 'Visakhapatnam',
      Country: 'India',
      Publish: true,
      Is_Locked: false,
      Job_Type: 'Full time',
      Work_Experience: '2-5 years',
      Salary: '2 - 4 L p.a.',
      Job_Description: '<p>Handle end-to-end non-IT recruitment across Visakhapatnam project sites, screen resumes, conduct interviews, and coordinate onboarding.</p>',
    }];
    return new Response(`<script>var jobs = JSON.parse('${escapeJsSingle(detailRecords)}');\n</script>`);
  };
  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['pbl transport corporation'], 'PBL Transport Corporation');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'HR - Recruiter');
    assert.equal(result.structuredJobs[0].salary, '2 - 4 L p.a.');
    assert.equal(result.structuredJobs[0].experience, '2-5 years');
    assert.equal(result.structuredJobs[0].apply_link, 'https://jobs.pbltransport.co.in/jobs/Careers/80871000000355005');
  } finally { globalThis.fetch = originalFetch; }
});

test('Phenom official careers portal retains active exact Visakhapatnam roles and rejects non-Vizag or expired roles', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes('/search-results')) {
      return new Response(`{"eagerLoadRefineSearch":${JSON.stringify({
        data: {
          jobs: [
            { jobId: 'P-104741', title: 'Technical Support Engineer - IX', city: 'Visakhapatnam', ml_skills: ['api', 'troubleshooting'] },
            { jobId: 'P-104742', title: 'Expired Vizag Role', city: 'Visakhapatnam' },
            { jobId: 'P-104847', title: 'Hyderabad Engineer', city: 'Hyderabad' },
          ],
        },
      })}}`);
    }
    const isExpired = url.includes('/P-104742/');
    return new Response(`{"jobDetail":${JSON.stringify({
      data: {
        job: {
          title: isExpired ? 'Expired Vizag Role' : 'Technical Support Engineer - IX',
          companyName: 'Phenom People Pvt Ltd',
          country: 'India',
          city: 'Visakhapatnam',
          location: 'Visakhapatnam, Andhra Pradesh, India',
          type: 'Full-Time',
          category: 'Customer Support',
          ml_skills: ['api', 'troubleshooting'],
          expiryDate: isExpired ? '2020-01-01' : null,
          description: '<p>Provide expert technical support for Phenom recruitment software, troubleshoot API integrations, and partner with product engineering teams in Visakhapatnam.</p>',
        },
      },
    })}}`);
  };
  try {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://www.phenom.com/careers', 'Phenom'),
      VERIFIED_VIZAG_PORTALS.phenom,
    );
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.phenom, 'Phenom');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Technical Support Engineer - IX');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].job_type, 'Full-Time');
    assert.equal(result.structuredJobs[0].category, 'Customer Support');
    assert.deepEqual(result.structuredJobs[0].skills, ['api', 'troubleshooting']);
    assert.equal(result.structuredJobs[0].apply_link, 'https://careers.phenom.com/global/en/job/P-104741/Technical-Support-Engineer-IX');
    assert.match(result.structuredJobs[0].description, /Provide expert technical support/);
  } finally { globalThis.fetch = originalFetch; }
});

test('Siemens official Avature portal retains exact Visakhapatnam roles and excludes non-Vizag roles', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes('/SearchJobs/Visakhapatnam')) {
      return new Response(`
        <article class="article article--result">
          <a class="link" href="https://jobs.siemens.com/en_US/externaljobs/JobDetail/530380">Disponent – Maintenance Planner</a>
        </article>
        <article class="article article--result">
          <a class="link" href="https://jobs.siemens.com/en_US/externaljobs/JobDetail/999001">Bengaluru Mobility Engineer</a>
        </article>
      `);
    }
    const isVizag = url.endsWith('/530380');
    const detailField = (label, value) => `<div class="article__content__view__field "><div class="article__content__view__field__label">${label}</div><div class="article__content__view__field__value">${value}</div></div>`;
    return new Response(`
      <meta property="og:title" content="${isVizag ? 'Disponent – Maintenance Planner' : 'Bengaluru Mobility Engineer'}" />
      ${detailField('Job ID', isVizag ? '530380' : '999001')}
      ${detailField('Company', 'Siemens Limited')}
      ${detailField('Field of work', 'Customer Services')}
      ${detailField('Experience level', 'Experienced Professional')}
      ${detailField('Job type', 'Full-time')}
      ${detailField('Work mode', 'Office/Site only')}
      ${detailField('Location(s)', `<ul class="list"><li class="list__item">${isVizag ? 'Visakhapatnam - Andhra Pradesh - India' : 'Bengaluru - Karnataka - India'}</li></ul>`)}
      <div class="article__content__view__field tf_replaceFieldVideoTokens"><div class="article__content__view__field__value"><p>Lead fleet maintenance planning, track allocation, and rolling stock service readiness for Siemens Mobility depot operations in Visakhapatnam.</p></div></div>
    `);
  };
  try {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://www.siemens.com/careers', 'Siemens'),
      VERIFIED_VIZAG_PORTALS.siemens,
    );
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.siemens, 'Siemens');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Disponent – Maintenance Planner');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].job_type, 'Full-Time');
    assert.equal(result.structuredJobs[0].work_mode, 'On-site');
    assert.equal(result.structuredJobs[0].category, 'Customer Services');
    assert.equal(result.structuredJobs[0].experience, 'Experienced Professional');
    assert.equal(result.structuredJobs[0].apply_link, 'https://jobs.siemens.com/en_US/externaljobs/JobDetail/530380');
    assert.match(result.structuredJobs[0].description, /Lead fleet maintenance planning/);
  } finally { globalThis.fetch = originalFetch; }
});

test('Shvintech India official careers page retains active exact-Vizag roles and excludes Hyderabad or stale roles', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    assert.equal(String(input), VERIFIED_VIZAG_PORTALS['shvintech india']);
    const jobs = [
      {
        id: 6716,
        title: 'Java Full-Stack Developer - Fresher',
        department: 'Engineering',
        category: 'engineering',
        location: 'Vizag – Work From Office',
        type: 'Full-Time',
        experience: 'Fresher',
        posted: '6 months ago',
        description: 'Applicants are expected to attend In-person Interview @ Hyderabad (or) Vizag location with 1 day prior notice.',
        responsibilities: ['Work with Core & Advance Java, JSP, JDBC, and Servlets'],
        requirements: ['Spring Framework (Spring Boot), Hibernate, SQL, and ReactJS'],
        skills: ['Java', 'Spring Boot', 'ReactJS', 'SQL'],
      },
      {
        id: 6715,
        title: 'Java Lead',
        department: 'Engineering',
        category: 'engineering',
        location: 'Hyderabad – Work From Office',
        type: 'Full-Time',
        experience: 'Lead Level',
        posted: '6 months ago',
        description: 'Lead backend engineering teams on Java Spring Boot and AI integration projects in Hyderabad.',
        responsibilities: ['Lead engineering delivery in Hyderabad'],
        requirements: ['Java and Spring Boot leadership experience'],
        skills: ['Java', 'Spring Boot'],
      },
      {
        id: 6701,
        title: 'Legacy Vizag Support Role',
        department: 'Support',
        category: 'support',
        location: 'Visakhapatnam',
        type: 'Full-Time',
        experience: '1-2 Years',
        posted: '2 years ago',
        description: 'Old expired support listing kept only to verify stale multi-year posts are excluded.',
        responsibilities: ['Support production applications'],
        requirements: ['1+ years experience'],
        skills: ['SQL'],
      },
    ];
    return new Response(`<script>(function(){const jobs = ${JSON.stringify(jobs)};})();</script>`);
  };
  try {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://shvintech.com/careers', 'Shvintech India'),
      VERIFIED_VIZAG_PORTALS['shvintech india'],
    );
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS['shvintech india'], 'Shvintech India');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Java Full-Stack Developer - Fresher');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].job_type, 'Full-Time');
    assert.equal(result.structuredJobs[0].work_mode, 'On-site');
    assert.equal(result.structuredJobs[0].category, 'Engineering');
    assert.equal(result.structuredJobs[0].experience, 'Fresher');
    assert.equal(result.structuredJobs[0].is_fresher, true);
    assert.equal(result.structuredJobs[0].apply_link, 'https://shvintech.com/careers/');
    assert.deepEqual(result.structuredJobs[0].skills, ['Java', 'Spring Boot', 'ReactJS', 'SQL']);
    assert.match(result.structuredJobs[0].description, /Core & Advance Java/);
  } finally { globalThis.fetch = originalFetch; }
});


test('SuccessFactors parses jobDate/jobFacility, paginates startrow, and sorts newest-first', async () => {
  const originalFetch = globalThis.fetch;
  const makeRow = (id, title, date, facility) => `
    <tr class="data-row">
      <td class="colDate"><span class="jobDate">${date}</span></td>
      <td class="colTitle"><a href="/job/Visakhapatnam-${id}/" class="jobTitle-link">${title}</a></td>
      <td class="colLocation"><span class="jobLocation">Visakhapatnam, Andhra Pradesh, India</span></td>
      <td class="colFacility"><span class="jobFacility">${facility}</span></td>
    </tr>`;

  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.includes('/search/') && !url.includes('startrow=')) {
      return new Response(`
        <span class="paginationLabel">Results <b>1 ? 1</b> of <b>2</b></span>
        <table>${makeRow('101', 'Older Role', 'Nov 20, 2026', 'Operations')}</table>
      `);
    }
    if (url.includes('startrow=1')) {
      return new Response(`
        <span class="paginationLabel">Results <b>2 ? 2</b> of <b>2</b></span>
        <table>${makeRow('202', 'Newer Role', 'Dec 2, 2026', 'Engineering')}</table>
      `);
    }
    if (url.includes('/job/Visakhapatnam-101/')) {
      return new Response('<nav>Site Header</nav><div class="jobDisplayShell"><div class="jobDisplay"><p>Detailed responsibilities for Older Role in Visakhapatnam plant operations and engineering maintenance.</p></div></div><div id="footer">Footer</div>');
    }
    if (url.includes('/job/Visakhapatnam-202/')) {
      return new Response('<nav>Site Header</nav><div class="jobDisplayShell"><div class="jobDisplay"><p>Detailed responsibilities for Newer Role in Visakhapatnam plant engineering projects and commissioning.</p></div></div><div id="footer">Footer</div>');
    }
    return new Response('', { status: 404 });
  };

  try {
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.brandix, 'Brandix');
    assert.equal(result.count, 2);
    assert.equal(result.structuredJobs[0].title, 'Newer Role');
    assert.equal(result.structuredJobs[0].category, 'Engineering');
    assert.equal(result.structuredJobs[0].posted_at, '2026-12-02T00:00:00.000Z');
    assert.equal(result.structuredJobs[1].title, 'Older Role');
    assert.equal(result.structuredJobs[1].posted_at, '2026-11-20T00:00:00.000Z');
    assert.doesNotMatch(result.structuredJobs[0].description, /Site Header/);
    assert.doesNotMatch(result.structuredJobs[0].description, /Footer/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Company Career Fetch: stale (>30d) or archived roles do not block new requisitions with the same title', async () => {
  const now = Date.now();
  const fortyDaysAgo = new Date(now - 40 * 24 * 60 * 60 * 1000).toISOString();
  const twoDaysAgo = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();

  const existingIndex = buildCompanyExistingJobIndex([
    {
      slug: 'executive-engineering-brandix',
      company: 'Brandix',
      title: 'Executive - Engineering',
      status: 'published',
      apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Engineering-Andh/45661044/',
      created_at: fortyDaysAgo,
      posted_at: fortyDaysAgo,
    },
    {
      slug: 'executive-cutting-brandix',
      company: 'Brandix',
      title: 'Executive - Cutting',
      status: 'archived',
      apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Cutting-Andh/61595344/',
      created_at: twoDaysAgo,
      posted_at: twoDaysAgo,
    },
  ]);

  // New requisition ID for Executive - Engineering should NOT be blocked by >30d old job
  const newReq = shouldSkipCompanyCareerJob(
    {
      title: 'Executive - Engineering',
      company: 'Brandix',
      location: 'Visakhapatnam, Andhra Pradesh, India',
      apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Engineering-Andh/62042544/',
    },
    VERIFIED_VIZAG_PORTALS.brandix,
    existingIndex,
  );
  assert.equal(newReq.skip, false);

  // Same old requisition ID MUST still be blocked even after 40 days
  const sameReq = shouldSkipCompanyCareerJob(
    {
      title: 'Executive - Engineering',
      company: 'Brandix',
      location: 'Visakhapatnam, Andhra Pradesh, India',
      apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Engineering-Andh/45661044/',
    },
    VERIFIED_VIZAG_PORTALS.brandix,
    existingIndex,
  );
  assert.equal(sameReq.skip, true);
  assert.match(sameReq.reason, /job posting ID already published/i);

  // Archived status should not block a new requisition with the same title
  const unblockedByArchived = shouldSkipCompanyCareerJob(
    {
      title: 'Executive - Cutting',
      company: 'Brandix',
      location: 'Visakhapatnam, Andhra Pradesh, India',
      apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Cutting-Andh/99999944/',
    },
    VERIFIED_VIZAG_PORTALS.brandix,
    existingIndex,
  );
  assert.equal(unblockedByArchived.skip, false);

  // Slug collision with >30d historical slug is deterministically disambiguated by date in pipeline
  let publishedSlug = '';
  const { stats } = await runSingleCompanyCareerPipeline({
    company: { name: 'Brandix', careersUrl: VERIFIED_VIZAG_PORTALS.brandix },
    accessToken: 'tok',
    existingJobs: [
      {
        slug: 'executive-engineering-jobs-vizag-brandix',
        company: 'Brandix',
        title: 'Executive - Engineering',
        status: 'published',
        apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Engineering-Andh/45661044/',
        created_at: fortyDaysAgo,
        posted_at: fortyDaysAgo,
      },
    ],
    seoGapMs: 0,
    services: {
      fetchCompanyCareerJobs: async () => ({
        ok: true,
        jobs: [
          {
            title: 'Executive - Engineering',
            company: 'Brandix',
            location: 'Visakhapatnam, Andhra Pradesh, India',
            apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Engineering-Andh/62042544/',
            posted_at: '2026-12-02T00:00:00.000Z',
            description: 'Manage plant electrical and mechanical engineering systems at Brandix Visakhapatnam.',
          },
        ],
      }),
      seoOptimizeExternalJob: async () => ({
        job: {
          slug: 'executive-engineering-jobs-vizag-brandix',
          title: 'Executive - Engineering',
          company: 'Brandix',
          location: 'Visakhapatnam, Andhra Pradesh, India',
          category: 'Engineering',
          job_type: 'Full-Time',
          experience: '2-4 years',
          apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Engineering-Andh/62042544/',
          short_description: 'Hiring Executive - Engineering at Brandix Visakhapatnam.',
          description: 'Manage plant electrical and mechanical engineering systems at Brandix Visakhapatnam.',
          responsibilities: ['Maintain plant utilities'],
          eligibility: ['B.Tech Engineering'],
          skills: ['Maintenance'],
        },
      }),
      createAdminJob: async (job) => {
        publishedSlug = job.slug;
        return { ...job, id: 'new-brandix-eng' };
      },
    },
  });
  assert.equal(stats.published, 1);
  assert.equal(publishedSlug, 'executive-engineering-jobs-vizag-brandix-2026-12-02');
});


test('Company Career Fetch: word-order title matching and Direct Company Website priority over Naukri', () => {
  const recent1 = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const recent2 = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString();

  // Token-sorted & shorthand matching
  const flippedKeys = getCompanyTitleDedupeKeys('Brandix', 'Technical Executive - Brandix, Vizag');
  const directKeys = getCompanyTitleDedupeKeys('Brandix', 'Executive - Technical');
  assert.ok(flippedKeys.some((k) => directKeys.includes(k)), 'Technical Executive should match Executive - Technical');

  const hrKeys = getCompanyTitleDedupeKeys('Brandix', 'HR Executive | Brandix');
  const humanResKeys = getCompanyTitleDedupeKeys('Brandix', 'Executive - Human Resources');
  assert.ok(hrKeys.some((k) => humanResKeys.includes(k)), 'HR Executive should match Executive - Human Resources');

  const seniorKeys = getCompanyTitleDedupeKeys('Brandix', 'Senior Executive - Engineering');
  const execKeys = getCompanyTitleDedupeKeys('Brandix', 'Executive - Engineering');
  assert.equal(seniorKeys.some((k) => execKeys.includes(k)), false, 'Senior Executive must remain distinct from Executive');

  // Direct Company Website upgrades third-party Naukri jobs
  const existingIndex = buildCompanyExistingJobIndex([
    {
      id: 'naukri-older',
      slug: 'executive-production-brandix-jobs-visakhapatnam-vizag',
      company: 'brandix',
      title: 'Production Executive | Brandix Visakhapatnam',
      status: 'published',
      source_name: 'naukri.com',
      apply_link: 'https://www.naukri.com/job-listings-111',
      created_at: recent1,
    },
    {
      id: 'naukri-newer',
      slug: 'executive-production-brandix-visakhapatnam-jobs',
      company: 'brandix',
      title: 'Executive - Production | Brandix',
      status: 'published',
      source_name: 'naukri.com',
      apply_link: 'https://www.naukri.com/job-listings-222',
      created_at: recent2,
    },
    {
      id: 'direct-existing',
      slug: 'executive-cutting-brandix',
      company: 'Brandix',
      title: 'Executive - Cutting',
      status: 'published',
      source_name: 'Direct Company Website',
      apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Cutting-Andh/61595344/',
      created_at: recent2,
    },
  ]);

  const directProduction = {
    title: 'Executive - Production',
    company: 'Brandix',
    location: 'Visakhapatnam, Andhra Pradesh, India',
    apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Production-Andh/60971344/',
  };

  // shouldSkipCompanyCareerJob still flags it as published to avoid duplicate rows...
  const skipRes = shouldSkipCompanyCareerJob(directProduction, VERIFIED_VIZAG_PORTALS.brandix, existingIndex);
  assert.equal(skipRes.skip, true);
  assert.match(skipRes.reason, /role already published/i);

  // ...and findUpgradeableThirdPartyMatches identifies the newest Naukri row to upgrade and older duplicate to archive
  const upgrade = findUpgradeableThirdPartyMatches(directProduction, VERIFIED_VIZAG_PORTALS.brandix, existingIndex);
  assert.ok(upgrade);
  assert.equal(upgrade.primary.id, 'naukri-newer');
  assert.equal(upgrade.duplicatesToArchive.length, 1);
  assert.equal(upgrade.duplicatesToArchive[0].id, 'naukri-older');

  // If a Direct Company Website listing already exists for that role, do not upgrade
  const directCutting = {
    title: 'Executive - Cutting',
    company: 'Brandix',
    location: 'Visakhapatnam, Andhra Pradesh, India',
    apply_link: 'https://careers.brandix.com/job/Visakhapatnam-Executive-Cutting-Andh/99999944/',
  };
  assert.equal(findUpgradeableThirdPartyMatches(directCutting, VERIFIED_VIZAG_PORTALS.brandix, existingIndex), null);
});

test('Hippo Cloud Technologies Next.js RSC portal retains active Visakhapatnam roles and excludes non-Vizag, closed, or expired roles', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    assert.equal(String(input), 'https://www.hippoclouds.com/careers');
    const initialJobs = [
      {
        id: 2,
        job_id: 'HC-JOB-2026-4344',
        slug: 'customer-care-executive-4344',
        title: 'Customer Care Executive',
        department: 'IT',
        employment_type: 'Full Time',
        experience_level: 'fresher',
        min_experience: null,
        max_experience: '1',
        fresher_eligible: false,
        country: 'India',
        city: 'Visakhapatnam',
        office_address: 'HippoClouds Tech Park, Visakhapatnam',
        work_mode: 'Onsite',
        short_summary: 'Provide customer service in Hindi and English.',
        about_role: 'Communicate with enterprise customers over voice calls and resolve support tickets.',
        responsibilities: '1. Address customer inquiries.\n2. Maintain detailed interaction logs.',
        deliverables: '',
        education_requirements: 'B.Com or Any Graduate',
        required_skills: ['MS Office', 'Hindi and English speaking fluency'],
        preferred_skills: [],
        salary_currency: 'INR',
        min_salary: '10000',
        max_salary: '15000',
        is_salary_public: true,
        benefits: ['Health Insurance'],
        status: 'Published',
        published_at: '$D2026-12-03T11:00:14.609Z',
        closing_date: '$D2027-01-30T00:00:00.000Z',
      },
      {
        id: 3,
        job_id: 'HC-JOB-2026-5501',
        slug: 'cloud-engineer-hyderabad-5501',
        title: 'Cloud Engineer',
        department: 'IT',
        employment_type: 'Full Time',
        experience_level: '2-4',
        country: 'India',
        city: 'Hyderabad',
        office_address: 'HITEC City, Hyderabad',
        work_mode: 'Onsite',
        about_role: 'Manage multi-region cloud infrastructure and CI/CD pipelines from our Hyderabad hub.',
        responsibilities: 'Operate Kubernetes clusters in Hyderabad.',
        required_skills: ['AWS'],
        status: 'Published',
        published_at: '$D2026-12-03T11:00:14.609Z',
        closing_date: '$D2027-01-30T00:00:00.000Z',
      },
      {
        id: 4,
        job_id: 'HC-JOB-2025-1001',
        slug: 'expired-vizag-role-1001',
        title: 'Expired Vizag Developer',
        department: 'IT',
        employment_type: 'Full Time',
        experience_level: '1-3',
        country: 'India',
        city: 'Visakhapatnam',
        work_mode: 'Onsite',
        about_role: 'Expired Visakhapatnam software developer posting retained to verify closing_date filtering.',
        required_skills: ['Node.js'],
        status: 'Published',
        published_at: '$D2025-01-01T00:00:00.000Z',
        closing_date: '$D2025-03-01T00:00:00.000Z',
      },
      {
        id: 5,
        job_id: 'HC-JOB-2026-9999',
        slug: 'closed-vizag-role-9999',
        title: 'Closed Vizag Analyst',
        department: 'IT',
        employment_type: 'Full Time',
        experience_level: '1-2',
        country: 'India',
        city: 'Visakhapatnam',
        work_mode: 'Onsite',
        about_role: 'Closed Visakhapatnam analyst posting retained to verify status filtering.',
        required_skills: ['SQL'],
        status: 'Closed',
        published_at: '$D2026-12-01T00:00:00.000Z',
        closing_date: '$D2027-03-01T00:00:00.000Z',
      },
    ];
    const flightPayload = JSON.stringify(`7:["$","$L1b",null,${JSON.stringify({ initialJobs })}]`);
    return new Response(`<html><body><script>self.__next_f.push([1,${flightPayload}])</script></body></html>`);
  };
  try {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://www.hippocloudtechnologies.com/careers', 'Hippo Cloud Technologies'),
      VERIFIED_VIZAG_PORTALS['hippo cloud technologies'],
    );
    const result = await scrapeVerifiedVizagPortal(
      VERIFIED_VIZAG_PORTALS['hippo cloud technologies'],
      'Hippo Cloud Technologies',
    );
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Customer Care Executive');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].category, 'IT');
    assert.equal(result.structuredJobs[0].job_type, 'Full-Time');
    assert.equal(result.structuredJobs[0].work_mode, 'On-site');
    assert.equal(result.structuredJobs[0].experience, 'Fresher');
    assert.equal(result.structuredJobs[0].is_fresher, true);
    assert.equal(result.structuredJobs[0].salary, '₹10,000 - ₹15,000');
    assert.equal(result.structuredJobs[0].posted_at, '2026-12-03T11:00:14.609Z');
    assert.equal(
      result.structuredJobs[0].apply_link,
      'https://www.hippoclouds.com/careers/customer-care-executive-4344',
    );
    assert.deepEqual(result.structuredJobs[0].skills, ['MS Office', 'Hindi and English speaking fluency']);
    assert.match(result.structuredJobs[0].description, /Health Insurance/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Swiggy official SmartRecruiters feed retains active exact-city Visakhapatnam roles and excludes non-Vizag or foreign postings', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const value = String(url);
    assert.match(value, /api\.smartrecruiters\.com\/v1\/companies\/SWIGGY\/postings/);
    if (value.includes('/postings?q=')) {
      return Response.json({
        content: [
          { id: '6000000001589001', location: { city: 'Visakhapatnam', country: 'in' } },
          { id: '6000000001589002', location: { city: 'Bengaluru', country: 'in' } },
          { id: '6000000001589003', location: { city: 'Visakhapatnam', country: 'in' } },
        ],
      });
    }
    if (value.endsWith('/6000000001589003')) {
      return Response.json({
        id: '6000000001589003',
        name: 'Foreign Employer Role',
        company: { identifier: 'OTHER' },
        location: { city: 'Visakhapatnam', country: 'in' },
        postingUrl: 'https://jobs.smartrecruiters.com/OTHER/6000000001589003-foreign',
        jobAd: { sections: { jobDescription: { text: '<p>Should be rejected because employer identifier does not match SWIGGY.</p>' } } },
      });
    }
    return Response.json({
      id: '6000000001589001',
      name: 'Growth Manager I',
      company: { identifier: 'SWIGGY' },
      location: { city: 'Visakhapatnam', country: 'in' },
      releasedDate: '2026-11-18T13:00:23.093Z',
      typeOfEmployment: { id: 'permanent', label: 'Full-time' },
      experienceLevel: { id: 'mid_senior_level', label: 'Mid-Senior level' },
      function: { id: 'sales', label: 'Sales' },
      postingUrl: 'https://jobs.smartrecruiters.com/SWIGGY/6000000001589001-growth-manager-i',
      jobAd: {
        sections: {
          jobDescription: {
            text: '<p>Manage city restaurant growth, drive key account acquisitions, coordinate marketplace operations, and expand Swiggy business in Visakhapatnam.</p>',
          },
        },
      },
    });
  };
  try {
    assert.equal(
      resolveCanonicalCareerPortalUrl('https://careers.swiggy.in/', 'Swiggy'),
      VERIFIED_VIZAG_PORTALS.swiggy,
    );
    const result = await scrapeVerifiedVizagPortal(VERIFIED_VIZAG_PORTALS.swiggy, 'Swiggy');
    assert.equal(result.count, 1);
    assert.equal(result.structuredJobs[0].title, 'Growth Manager I');
    assert.equal(result.structuredJobs[0].location, 'Visakhapatnam, Andhra Pradesh, India');
    assert.equal(result.structuredJobs[0].category, 'Sales');
    assert.equal(result.structuredJobs[0].job_type, 'Full-Time');
    assert.equal(result.structuredJobs[0].experience, 'Mid-Senior level');
    assert.equal(result.structuredJobs[0].posted_at, '2026-11-18T13:00:23.093Z');
    assert.equal(
      result.structuredJobs[0].apply_link,
      'https://jobs.smartrecruiters.com/SWIGGY/6000000001589001-growth-manager-i',
    );
    assert.match(result.structuredJobs[0].description, /Manage city restaurant growth/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
