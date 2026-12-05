/**
 * Single-company career page scraper & Gemini Vizag job extraction helpers
 * for `fetch-external-jobs` (`mode: 'company_careers'`).
 */

export type CompanyCareerTarget = {
  name: string;
  careers_url: string;
  website?: string | null;
  category?: string | null;
  location?: string | null;
};

export type ExtractedCompanyCareerJob = {
  title?: string;
  company?: string;
  location?: string;
  category?: string;
  job_type?: string;
  work_mode?: string;
  experience?: string;
  is_fresher?: boolean;
  salary?: string;
  apply_link?: string;
  posted_at?: string;
  short_description?: string;
  description?: string;
  responsibilities?: string[];
  eligibility?: string[];
  skills?: string[];
};

export const VERIFIED_VIZAG_PORTALS: Record<string, string> = {
  brandix: 'https://careers.brandix.com/search/?q=&locationsearch=Visakhapatnam',
  'gmr group': 'https://careers.gmrgroup.in/search/?q=&locationsearch=Visakhapatnam',
  wns: 'https://careers.smartrecruiters.com/WNSGlobalServices144?search=Visakhapatnam',
  'fluentgrid limited': 'https://fluentgrid.com/careers/?job__location_spec=visakhapatnam',
  fluentgrid: 'https://fluentgrid.com/careers/?job__location_spec=visakhapatnam',
  'asian paints': 'https://careers.asianpaints.com/search/?q=&locationsearch=Visakhapatnam',
  'idfc first bank': 'https://careers.idfcfirst.bank.in/in/en/search-results?keywords=Visakhapatnam',
  jll: 'https://jll.wd1.myworkdayjobs.com/JLLCareers?locations=38ccc50fa540014356996861e2cc9f0e',
  marriott: 'https://careers.marriott.com/jobs?filter%5Bcity%5D%5B0%5D=Visakhapatnam',
  accor: 'https://careers.accor.com/global/en/jobs?options=992&page=1',
  amazon: 'https://www.amazon.jobs/en/search?city=Visakhapatnam&country=IND&county=Visakhapatnam&latitude=17.7199&loc_query=Visakhapatnam%2C+Andhra+Pradesh%2C+India&longitude=83.26281&radius=24km&region=Andhra+Pradesh',
  'vodafone idea limited': 'https://careers.vodafoneidea.com/search/?q=&locationsearch=Visakhapatnam',
  'h&m': 'https://careers.smartrecruiters.com/HMGroup?search=Vishakhapatnam',
  'celestinfo software solutions pvt. ltd.': 'https://www.celestinfo.com/careers.html',
  xtglobal: 'https://xtglobal.zohorecruit.in/jobs/Careers',
  'sails software': 'https://careers.sailssoftware.com/sailssoftware/',
  'miracle software systems': 'https://careers.miraclesoft.com/open-positions/',
  'miracle software systems inc.': 'https://careers.miraclesoft.com/open-positions/',
  'miracle software systems inc': 'https://careers.miraclesoft.com/open-positions/',
  miraclesoft: 'https://careers.miraclesoft.com/open-positions/',
  innocito: 'https://innocito.com/careers',
  paytm: 'https://jobs.lever.co/paytm?by=location&location=Vizag%2C+Andhra+Pradesh',
  'radisson hotel group': 'https://careers.smartrecruiters.com/RHG?search=Visakhapatnam',
  wipro: 'https://careers.wipro.com/search/?q=&locationsearch=Visakhapatnam',
  concentrix: 'https://jobs.concentrix.com/job-search/?country=India&city=Visakhapatnam',
  'cushman & wakefield': 'https://cw.wd1.myworkdayjobs.com/External?q=Vizag',
  'credit saison india': 'https://saison.wd102.myworkdayjobs.com/Credit_Saison_India?q=Visakhapatnam',
  'credit saison': 'https://saison.wd102.myworkdayjobs.com/Credit_Saison_India?q=Visakhapatnam',
  'growww tech': 'https://growwwtech.com/careers',
  'dmart - avenue supermarts ltd': 'https://careers.dmartindia.com/ASL/search/?q=&locationsearch=Visakhapatnam',
  "dr. reddy's laboratories": 'https://careers.smartrecruiters.com/DrReddysLaboratoriesLimited?search=Visakhapatnam',
  medfar: 'https://careers.smartrecruiters.com/Medfar?search=Visakhapatnam',
  'varex imaging manufacturing india pvt. ltd.': 'https://vareximaging.wd103.myworkdayjobs.com/External_Career_Site?locations=6dd16ee3ba301001dd775f79921c0000',
  rotork: 'https://careers.smartrecruiters.com/Rotork1?search=Visakhapatnam',
  inventrax: 'https://pms.inventrax.com/hiring?q=Vishakapatnam',
  'sri tech solutions inc.': 'https://sritechsolutions.com/job-openings/?job__location_spec=visakhapatnam',
  'sri tech solutions': 'https://sritechsolutions.com/job-openings/?job__location_spec=visakhapatnam',
  'sri tech': 'https://sritechsolutions.com/job-openings/?job__location_spec=visakhapatnam',
  'infinite computer solutions': 'https://sjobs.brassring.com/TGNewUI/Search/Home/Home?partnerid=26656&siteid=5008#keyWord=Visakhapatnam',
  'pbl transport corporation': 'https://jobs.pbltransport.co.in/jobs/Careers',
  'pbl transport corporation private limited': 'https://jobs.pbltransport.co.in/jobs/Careers',
  phenom: 'https://careers.phenom.com/global/en/search-results?keywords=Visakhapatnam',
  'phenom people': 'https://careers.phenom.com/global/en/search-results?keywords=Visakhapatnam',
  siemens: 'https://jobs.siemens.com/en_US/externaljobs/SearchJobs/Visakhapatnam?listFilterMode=1',
  'siemens limited': 'https://jobs.siemens.com/en_US/externaljobs/SearchJobs/Visakhapatnam?listFilterMode=1',
  'shvintech india': 'https://shvintech.com/careers/',
  shvintech: 'https://shvintech.com/careers/',
  'hippo cloud technologies': 'https://www.hippoclouds.com/careers',
  'hippo cloud': 'https://www.hippoclouds.com/careers',
  hippocloud: 'https://www.hippoclouds.com/careers',
  hippoclouds: 'https://www.hippoclouds.com/careers',
  swiggy: 'https://careers.smartrecruiters.com/SWIGGY?search=Visakhapatnam',
};

function decodeHtmlEntities(text: string): string {
  return text
    .replaceAll('&quot;', '"')
    .replaceAll('&#34;', '"')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&#39;', "'");
}

function decodeJsSingleQuotedJson(text: string): string {
  return text.replace(/\\(x[0-9A-Fa-f]{2}|u[0-9A-Fa-f]{4}|.)/g, (_match, esc: string) => {
    if (esc.startsWith('x')) return String.fromCharCode(parseInt(esc.slice(1), 16));
    if (esc.startsWith('u')) return String.fromCharCode(parseInt(esc.slice(1), 16));
    if (esc === 'n') return '\n';
    if (esc === 'r') return '\r';
    if (esc === 't') return '\t';
    if (esc === '\\') return '\\';
    return esc;
  });
}

function parseZohoRecruitListingJobs(html: string): Record<string, unknown>[] {
  for (const match of html.matchAll(/<input\b[^>]*type=["']hidden["'][^>]*value=["'](\[\{[^"']+)["']/gi)) {
    try {
      const decoded = decodeHtmlEntities(match[1]);
      if (!decoded.includes('"Posting_Title"')) continue;
      const records = JSON.parse(decoded);
      if (Array.isArray(records)) return records as Record<string, unknown>[];
    } catch { /* Continue checking other hidden JSON inputs. */ }
  }
  return [];
}

function embeddedCareerData(html: string, key: string) {
  const marker = `"${key}":`;
  const offset = html.indexOf(marker);
  if (offset < 0) return null;
  const start = offset + marker.length;
  let depth = 0, quoted = false, escaped = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) {
      try { return JSON.parse(html.slice(start, i + 1)); } catch { return null; }
    }
  }
  return null;
}

function parseJsonArrayAt(text: string, start: number): Record<string, unknown>[] {
  if (start < 0 || text[start] !== '[') return [];
  let depth = 0, quoted = false, escaped = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '[') depth++;
    else if (c === ']' && --depth === 0) {
      try {
        const value = JSON.parse(text.slice(start, i + 1));
        return Array.isArray(value) ? value : [];
      } catch { return []; }
    }
  }
  return [];
}

/** Parse Shvintech India's server-rendered embedded jobs JSON and retain only active exact-Vizag roles. */
export function parseShvintechVizagJobs(html: string, url: string, company: string): ExtractedCompanyCareerJob[] {
  const match = html.match(/\bconst\s+jobs\s*=\s*\[/);
  if (!match || match.index === undefined) return [];
  const arrayStart = match.index + match[0].length - 1;
  const records = parseJsonArrayAt(html, arrayStart);
  return records.flatMap((record) => {
    const id = String(record.id ?? '').trim();
    const title = String(record.title || '').trim();
    const locationRaw = String(record.location || '').trim();
    const posted = String(record.posted || '').trim();
    if (!/^\d+$/.test(id) || !title || !/\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(locationRaw)) return [];
    if (/\b\d+\s+years?\s+ago\b/i.test(posted)) return [];

    const responsibilities = Array.isArray(record.responsibilities)
      ? record.responsibilities.map((item) => String(item || '').trim()).filter(Boolean)
      : [];
    const eligibility = Array.isArray(record.requirements)
      ? record.requirements.map((item) => String(item || '').trim()).filter(Boolean)
      : [];
    const skills = Array.isArray(record.skills)
      ? record.skills.map((item) => String(item || '').trim()).filter(Boolean)
      : [];

    const sections: string[] = [];
    const baseDesc = String(record.description || '').trim();
    if (baseDesc) sections.push(baseDesc);
    if (responsibilities.length > 0) {
      sections.push(`Responsibilities:\n${responsibilities.map((item) => `- ${item}`).join('\n')}`);
    }
    if (eligibility.length > 0) {
      sections.push(`Requirements:\n${eligibility.map((item) => `- ${item}`).join('\n')}`);
    }
    const description = sections.join('\n\n').slice(0, 20000);
    if (description.length < 80) return [];

    const rawType = String(record.type || '').trim();
    const job_type = /part[- ]?time/i.test(rawType)
      ? 'Part-Time'
      : /intern/i.test(rawType)
        ? 'Internship'
        : /contract/i.test(rawType)
          ? 'Contract'
          : 'Full-Time';
    const work_mode = /remote/i.test(locationRaw)
      ? 'Remote'
      : /hybrid/i.test(locationRaw)
        ? 'Hybrid'
        : /work\s*from\s*office|onsite|on-site/i.test(locationRaw)
          ? 'On-site'
          : undefined;
    const experience = String(record.experience || '').trim() || undefined;
    const is_fresher = /\bfresher\b/i.test(`${title} ${experience || ''}`);

    return [{
      title,
      company,
      location: 'Visakhapatnam, Andhra Pradesh, India',
      category: String(record.department || '').trim() || undefined,
      job_type,
      work_mode,
      experience,
      is_fresher,
      responsibilities: responsibilities.length > 0 ? responsibilities : undefined,
      eligibility: eligibility.length > 0 ? eligibility : undefined,
      skills,
      short_description: `Official Shvintech India vacancy ${id} (${locationRaw}).`,
      description,
      apply_link: url,
    }];
  });
}

function embeddedJsonArray(text: string, key: string): Record<string, unknown>[] {
  const marker = `"${key}":[`;
  const offset = text.indexOf(marker);
  if (offset < 0) return [];
  return parseJsonArrayAt(text, offset + marker.length - 1);
}

function extractNextFlightChunks(html: string): string {
  return [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)/g)]
    .flatMap((match) => {
      try { return [JSON.parse(match[1]) as string]; } catch { return []; }
    })
    .join('\n');
}

function parseFlightDate(raw: unknown): string | undefined {
  const value = String(raw || '').replace(/^\$D/, '').trim();
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
}

function splitListLines(raw: unknown): string[] {
  return String(raw || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[•*-]|\d+\.)\s*/, '').trim())
    .filter(Boolean);
}

/** Parse Hippo Cloud Technologies' Next.js RSC `initialJobs` payload and retain only active exact-Vizag roles. */
export function parseHippoCloudVizagJobs(html: string, url: string, company: string): ExtractedCompanyCareerJob[] {
  const records = embeddedJsonArray(extractNextFlightChunks(html), 'initialJobs');
  const now = Date.now();
  return records.flatMap((record) => {
    const title = String(record.title || '').trim();
    const slug = String(record.slug || '').trim().replace(/^\/+/, '');
    const status = String(record.status || '').trim();
    if (!title || !slug || (status && !/^(published|active|open)$/i.test(status))) return [];

    const closingIso = parseFlightDate(record.closing_date);
    if (closingIso && Date.parse(closingIso) < now) return [];

    const country = String(record.country || '').trim();
    if (country && !/\bindia\b/i.test(country)) return [];

    const city = String(record.city || '').trim();
    const officeAddress = String(record.office_address || '').trim();
    const locationTarget = city || officeAddress;
    if (!/\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(locationTarget)) return [];

    const responsibilities = splitListLines(record.responsibilities);
    const eligibility = splitListLines(record.education_requirements);
    const deliverables = splitListLines(record.deliverables);
    const benefits = Array.isArray(record.benefits)
      ? record.benefits.map((item) => String(item || '').trim()).filter(Boolean)
      : [];
    const skills = [...new Set([
      ...(Array.isArray(record.required_skills) ? record.required_skills : []),
      ...(Array.isArray(record.preferred_skills) ? record.preferred_skills : []),
    ].map((item) => String(item || '').trim()).filter(Boolean))];

    const sections: string[] = [];
    const aboutRole = String(record.about_role || '').trim();
    if (aboutRole) sections.push(aboutRole);
    if (responsibilities.length > 0) {
      sections.push(`Responsibilities:\n${responsibilities.map((item) => `- ${item}`).join('\n')}`);
    }
    if (deliverables.length > 0) {
      sections.push(`Deliverables:\n${deliverables.map((item) => `- ${item}`).join('\n')}`);
    }
    if (eligibility.length > 0) {
      sections.push(`Education & Requirements:\n${eligibility.map((item) => `- ${item}`).join('\n')}`);
    }
    if (benefits.length > 0) {
      sections.push(`Benefits: ${benefits.join(', ')}`);
    }
    const description = sections.join('\n\n').slice(0, 20000);
    if (description.length < 80) return [];

    const rawType = String(record.employment_type || '').trim();
    const job_type = /part[- ]?time/i.test(rawType)
      ? 'Part-Time'
      : /intern/i.test(rawType)
        ? 'Internship'
        : /contract/i.test(rawType)
          ? 'Contract'
          : 'Full-Time';
    const rawWorkMode = String(record.work_mode || '').trim();
    const work_mode = /remote/i.test(rawWorkMode)
      ? 'Remote'
      : /hybrid/i.test(rawWorkMode)
        ? 'Hybrid'
        : /on[- ]?site|onsite|office/i.test(rawWorkMode)
          ? 'On-site'
          : undefined;

    const expLevel = String(record.experience_level || '').trim();
    const minExp = String(record.min_experience ?? '').trim();
    const maxExp = String(record.max_experience ?? '').trim();
    const experience = /^fresher$/i.test(expLevel)
      ? 'Fresher'
      : minExp && maxExp
        ? `${minExp}-${maxExp} years`
        : expLevel || undefined;
    const is_fresher = Boolean(record.fresher_eligible) || /\bfresher\b/i.test(`${title} ${expLevel}`);

    const minSal = String(record.min_salary ?? '').trim();
    const maxSal = String(record.max_salary ?? '').trim();
    const currency = String(record.salary_currency || 'INR').trim().toUpperCase();
    const salaryPrefix = currency === 'INR' ? '₹' : `${currency} `;
    const formatSal = (val: string) => (/^\d+$/.test(val) ? Number(val).toLocaleString('en-IN') : val);
    const salary = record.is_salary_public && (minSal || maxSal)
      ? (minSal && maxSal
        ? `${salaryPrefix}${formatSal(minSal)} - ${salaryPrefix}${formatSal(maxSal)}`
        : `${salaryPrefix}${formatSal(minSal || maxSal)}`)
      : undefined;

    const jobCode = String(record.job_id || record.id || '').trim();
    const short_description = String(record.short_summary || '').trim()
      || (jobCode ? `Official Hippo Cloud Technologies vacancy ${jobCode}.` : undefined);
    const posted_at = parseFlightDate(record.published_at || record.created_at);

    return [{
      title,
      company,
      location: 'Visakhapatnam, Andhra Pradesh, India',
      category: String(record.department || record.category || '').trim() || undefined,
      job_type,
      work_mode,
      experience,
      is_fresher,
      salary,
      posted_at,
      responsibilities: responsibilities.length > 0 ? responsibilities : undefined,
      eligibility: eligibility.length > 0 ? eligibility : undefined,
      skills,
      short_description,
      description,
      apply_link: new URL(`/careers/${slug}`, url).href,
    }];
  });
}

/** Parse the employer's server-rendered Next.js vacancy records, not visible accordion text. */
export function parseInnocitoVizagJobs(html: string, url: string, company: string): ExtractedCompanyCareerJob[] {
  return embeddedJsonArray(extractNextFlightChunks(html), 'jobs').flatMap((record) => {
    const location = String(record.location || '');
    const title = String(record.title || '').trim();
    const jobNumber = String(record.jobNumber || '').trim();
    const description = String(record.description || '').trim();
    if (!/^vizag$/i.test(location) || !title || !/^ATCI-[A-Z0-9-]+$/i.test(jobNumber) || description.length < 80) return [];
    return [{
      title,
      company,
      location: 'Visakhapatnam, Andhra Pradesh, India',
      job_type: String(record.type || ''),
      experience: String(record.experience || ''),
      skills: [String(record.requiredSkill || record.skill || '')].filter(Boolean),
      short_description: `Official Innocito vacancy ${jobNumber}.`,
      description,
      apply_link: url,
    }];
  });
}

/** SuccessFactors repeats mobile/desktop links; read one record per result row. */
export function parseSuccessFactorsVizagJobs(html: string, baseUrl: string, company: string): ExtractedCompanyCareerJob[] {
  const jobs: ExtractedCompanyCareerJob[] = [];
  for (const row of html.match(/<tr\b[^>]*class=["'][^"']*\bdata-row\b[^"']*["'][^>]*>[\s\S]*?<\/tr>/gi) || []) {
    const anchor = row.match(/<a\b([^>]*)>([\s\S]*?)<\/a>/i);
    const href = anchor?.[1].match(/href=["']([^"']+)["']/i)?.[1];
    const location = row.match(/<span\b[^>]*class=["']jobLocation["'][^>]*>\s*([^<]+)/i)?.[1]?.trim();
    if (!href || !location || !/\bvisakhapatnam\b/i.test(location)) continue;
    const apply = new URL(href.replace(/&amp;/g, '&'), baseUrl);
    if (apply.origin !== new URL(baseUrl).origin || !apply.pathname.startsWith('/job/')) continue;
    const dateRaw = row.match(/<span\b[^>]*class=["'][^"']*\bjobDate\b[^"']*["'][^>]*>\s*([^<]+)/i)?.[1]?.trim();
    const parsedDate = dateRaw
      ? Date.parse(/\b(UTC|GMT|[+-]\d{2}:?\d{2})\b/i.test(dateRaw) ? dateRaw : `${dateRaw} UTC`)
      : NaN;
    const posted_at = Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : undefined;    const facilityRaw = row.match(/<span\b[^>]*class=["'][^"']*\bjobFacility\b[^"']*["'][^>]*>\s*([^<]+)/i)?.[1]?.trim();
    const category = facilityRaw && !/^all$/i.test(facilityRaw) ? decodeHtmlEntities(facilityRaw) : undefined;
    jobs.push({
      title: htmlToCleanMarkdown(anchor?.[2] || '', baseUrl),
      company,
      location,
      apply_link: apply.href,
      ...(category ? { category } : {}),
      ...(posted_at ? { posted_at } : {}),
    });
  }
  return jobs;
}

/** Read official filtered listings and each posting's description directly. */
export async function scrapeVerifiedVizagPortal(url: string, company: string) {
  const parsedUrl = new URL(url);
  const host = parsedUrl.hostname;
  const amazon = host === 'www.amazon.jobs' && parsedUrl.pathname === '/en/search' && parsedUrl.searchParams.get('city') === 'Visakhapatnam';
  const hm = host === 'careers.smartrecruiters.com' && parsedUrl.pathname === '/HMGroup' && parsedUrl.searchParams.get('search') === 'Vishakhapatnam';
  const celestinfo = ['celestinfo.com', 'www.celestinfo.com'].includes(host) && parsedUrl.pathname === '/careers.html';
  const successFactors = ['careers.brandix.com', 'careers.gmrgroup.in', 'careers.asianpaints.com', 'careers.vodafoneidea.com'].includes(host);
  const idfc = host === 'careers.idfcfirst.bank.in';
  const phenom = ['careers.phenom.com', 'careers.phenompeople.com'].includes(host)
    && parsedUrl.pathname === '/global/en/search-results'
    && /\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(parsedUrl.searchParams.get('keywords') || '');
  const marriott = host === 'careers.marriott.com' && new URL(url).pathname === '/jobs';
  const accor = host === 'careers.accor.com' && new URL(url).pathname === '/global/en/jobs';
  const wns = host === 'careers.smartrecruiters.com' && new URL(url).pathname === '/WNSGlobalServices144';
  const fluentgrid = host === 'fluentgrid.com' && new URL(url).searchParams.get('job__location_spec') === 'visakhapatnam';
  const xtglobal = host === 'xtglobal.zohorecruit.in' && parsedUrl.pathname === '/jobs/Careers';
  const sailsSoftware = host === 'careers.sailssoftware.com' && parsedUrl.pathname.startsWith('/sailssoftware');
  const miracle = host === 'careers.miraclesoft.com' && parsedUrl.pathname === '/open-positions/';
  const innocito = ['innocito.com', 'www.innocito.com'].includes(host) && parsedUrl.pathname === '/careers';
  const paytm = host === 'jobs.lever.co' && parsedUrl.pathname === '/paytm' && parsedUrl.searchParams.get('location') === 'Vizag, Andhra Pradesh';
  const radisson = host === 'careers.smartrecruiters.com' && parsedUrl.pathname === '/RHG' && parsedUrl.searchParams.get('search') === 'Visakhapatnam';
  const wipro = host === 'careers.wipro.com' && parsedUrl.pathname === '/search/' && parsedUrl.searchParams.get('locationsearch') === 'Visakhapatnam';
  const concentrix = host === 'jobs.concentrix.com' && parsedUrl.pathname === '/job-search/' && parsedUrl.searchParams.get('country') === 'India' && parsedUrl.searchParams.get('city') === 'Visakhapatnam';
  const cushman = host === 'cw.wd1.myworkdayjobs.com' && parsedUrl.pathname === '/External' && parsedUrl.searchParams.get('q') === 'Vizag';
  const creditSaison = host === 'saison.wd102.myworkdayjobs.com' && parsedUrl.pathname === '/Credit_Saison_India' && parsedUrl.searchParams.get('q') === 'Visakhapatnam';
  const growww = host === 'growwwtech.com' && parsedUrl.pathname === '/careers';
  const dmart = host === 'careers.dmartindia.com' && parsedUrl.pathname === '/ASL/search/' && parsedUrl.searchParams.get('locationsearch') === 'Visakhapatnam';
  const drReddy = host === 'careers.smartrecruiters.com' && parsedUrl.pathname === '/DrReddysLaboratoriesLimited' && parsedUrl.searchParams.get('search') === 'Visakhapatnam';
  const medfar = host === 'careers.smartrecruiters.com' && parsedUrl.pathname === '/Medfar' && parsedUrl.searchParams.get('search') === 'Visakhapatnam';
  const rotork = host === 'careers.smartrecruiters.com' && parsedUrl.pathname === '/Rotork1' && parsedUrl.searchParams.get('search') === 'Visakhapatnam';
  const inventrax = host === 'pms.inventrax.com' && parsedUrl.pathname === '/hiring' && parsedUrl.searchParams.get('q') === 'Vishakapatnam';
  const varex = host === 'vareximaging.wd103.myworkdayjobs.com' && parsedUrl.pathname === '/External_Career_Site' && parsedUrl.searchParams.get('locations') === '6dd16ee3ba301001dd775f79921c0000';
  const sriTech = ['sritechsolutions.com', 'www.sritechsolutions.com'].includes(host) && parsedUrl.pathname.startsWith('/job-openings');
  const infinite = host === 'sjobs.brassring.com' && parsedUrl.searchParams.get('partnerid') === '26656' && parsedUrl.searchParams.get('siteid') === '5008';
  const pblTransport = host === 'jobs.pbltransport.co.in' && parsedUrl.pathname === '/jobs/Careers';
  const siemens = host === 'jobs.siemens.com' && parsedUrl.pathname === '/en_US/externaljobs/SearchJobs/Visakhapatnam';
  const shvintech = ['shvintech.com', 'www.shvintech.com'].includes(host) && /^\/careers\/?$/i.test(parsedUrl.pathname);
  const hippoCloud = ['hippoclouds.com', 'www.hippoclouds.com'].includes(host) && /^\/careers\/?$/i.test(parsedUrl.pathname);
  const swiggy = host === 'careers.smartrecruiters.com' && parsedUrl.pathname === '/SWIGGY' && parsedUrl.searchParams.get('search') === 'Visakhapatnam';
  if (!successFactors && !wns && !fluentgrid && !idfc && !phenom && !marriott && !accor && !amazon && !hm && !celestinfo && !xtglobal && !sailsSoftware && !miracle && !innocito && !paytm && !radisson && !wipro && !concentrix && !cushman && !creditSaison && !growww && !dmart && !drReddy && !medfar && !rotork && !varex && !inventrax && !sriTech && !infinite && !pblTransport && !siemens && !shvintech && !hippoCloud && !swiggy) return null;
  if (siemens) {
    const listing = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      signal: AbortSignal.timeout(20000),
    });
    if (!listing.ok) throw new Error(`Official careers search returned ${listing.status}`);
    const html = await listing.text();
    const detailUrls = [...new Set(
      [...html.matchAll(/href=["']((?:https:\/\/jobs\.siemens\.com)?\/en_US\/externaljobs\/JobDetail\/(\d+))["']/gi)]
        .map((match) => `https://jobs.siemens.com/en_US/externaljobs/JobDetail/${match[2]}`),
    )];
    const jobs: ExtractedCompanyCareerJob[] = [];
    for (let i = 0; i < detailUrls.length; i += 5) {
      const batch = await Promise.all(detailUrls.slice(i, i + 5).map(async (apply_link) => {
        try {
          const jobId = apply_link.split('/').pop() || '';
          const response = await fetch(apply_link, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
            signal: AbortSignal.timeout(15000),
          });
          if (!response.ok) return null;
          const detail = await response.text();
          const fields = new Map<string, string>();
          let descHtml = '';
          for (const m of detail.matchAll(/<div class=["']article__content__view__field([^"']*)["'][^>]*>\s*(?:<div class=["']article__content__view__field__label["'][^>]*>\s*([\s\S]*?)\s*<\/div>\s*)?<div class=["']article__content__view__field__value["'][^>]*>([\s\S]*?)<\/div>\s*<\/div>/gi)) {
            const cls = (m[1] || '').trim();
            const label = decodeHtmlEntities((m[2] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()).toLowerCase();
            const valueHtml = m[3] || '';
            if (cls.includes('tf_replaceFieldVideoTokens')) {
              descHtml = valueHtml;
              continue;
            }
            if (label) {
              fields.set(label, valueHtml);
            }
          }
          const fieldText = (name: string) =>
            decodeHtmlEntities((fields.get(name) || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
          const parsedId = fieldText('job id');
          if (parsedId && parsedId !== jobId) return null;
          const employer = fieldText('company');
          if (employer && !/^siemens\b/i.test(employer)) return null;
          const locationText = fieldText('location(s)');
          if (!/\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(locationText) || /\bindia\b/i.test(locationText) === false) return null;
          const rawTitle = detail.match(/<meta\b[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i)?.[1]
            || detail.match(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/i)?.[1]
            || '';
          const title = decodeHtmlEntities(rawTitle.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
          const description = htmlToCleanMarkdown(descHtml, apply_link).slice(0, 20000);
          if (!title || description.length < 80) return null;
          const rawJobType = fieldText('job type');
          const job_type = /part[- ]?time/i.test(rawJobType)
            ? 'Part-Time'
            : /intern/i.test(rawJobType)
              ? 'Internship'
              : /contract/i.test(rawJobType)
                ? 'Contract'
                : 'Full-Time';
          const rawWorkMode = fieldText('work mode');
          const work_mode = /remote/i.test(rawWorkMode)
            ? 'Remote'
            : /hybrid/i.test(rawWorkMode)
              ? 'Hybrid'
              : rawWorkMode
                ? 'On-site'
                : undefined;
          return {
            title,
            company,
            location: 'Visakhapatnam, Andhra Pradesh, India',
            category: fieldText('field of work') || undefined,
            job_type,
            work_mode,
            experience: fieldText('experience level') || undefined,
            description,
            apply_link,
          } as ExtractedCompanyCareerJob;
        } catch {
          return null;
        }
      }));
      jobs.push(...batch.filter((job): job is ExtractedCompanyCareerJob => job !== null));
    }
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (infinite) {
    const search = await fetch('https://sjobs.brassring.com/TGNewUI/Search/Ajax/ProcessSortAndShowMoreJobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ partnerId: '26656', siteId: '5008', keyword: 'Visakhapatnam', pageNumber: 1 }),
      signal: AbortSignal.timeout(20000),
    });
    if (!search.ok) throw new Error(`Official careers API returned ${search.status}`);
    const payload = await search.json();
    const jobIds = [...new Set(
      (Array.isArray(payload?.Jobs?.Job) ? payload.Jobs.Job : [])
        .map((row: Record<string, unknown>) => {
          const link = String(row.Link || '');
          const match = link.match(/[?&]jobid=(\d+)/i);
          return link.startsWith('https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad?partnerid=26656&siteid=5008&PageType=JobDetails&jobid=') && match ? match[1] : '';
        })
        .filter((id: string) => /^\d+$/.test(id)),
    )];
    const jobs = (await Promise.all(jobIds.map(async (jobId) => {
      try {
        const apply_link = `https://sjobs.brassring.com/TGnewUI/Search/home/HomeWithPreLoad?partnerid=26656&siteid=5008&PageType=JobDetails&jobid=${jobId}`;
        const response = await fetch(apply_link, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) return null;
        const detail = await response.text();
        const tag = detail.match(/<input\b[^>]*id=["']preLoadJSON["'][^>]*>/i)?.[0] || '';
        const rawValue = tag.match(/value=["']([^"']+)["']/i)?.[1] || '';
        if (!rawValue) return null;
        const preLoad = JSON.parse(decodeHtmlEntities(rawValue));
        const questions = Array.isArray(preLoad?.Jobdetails?.JobDetailQuestions)
          ? (preLoad.Jobdetails.JobDetailQuestions as Array<{ QuestionName?: string; VerityZone?: string; AnswerValue?: string }>)
          : [];
        const byZone = new Map<string, string>();
        for (const q of questions) {
          const key = String(q.VerityZone || q.QuestionName || '').trim().toLowerCase();
          if (key && q.AnswerValue !== undefined && q.AnswerValue !== null) {
            byZone.set(key, String(q.AnswerValue));
          }
        }
        const employer = (byZone.get('formtext8') || '').trim();
        const locationText = `${byZone.get('formtext4') || ''} ${byZone.get('formtext24') || ''}`.trim();
        const title = htmlToCleanMarkdown(byZone.get('jobtitle') || '', apply_link).replace(/\s+/g, ' ').trim();
        const reqId = (byZone.get('reqid') || '').trim();
        const autoReq = (byZone.get('autoreq') || '').trim();
        const rawDesc = byZone.get('jobdescription') || byZone.get('job description') || '';
        const description = htmlToCleanMarkdown(rawDesc, apply_link).slice(0, 20000);
        if (employer && !/^Infinite Computer Solutions\b/i.test(employer)) return null;
        if (reqId && reqId !== jobId) return null;
        if (!autoReq || !/\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(locationText) || !title || description.length < 80) return null;
        const skillsText = (byZone.get('formtext11') || '').trim();
        return {
          title,
          company,
          location: 'Visakhapatnam, Andhra Pradesh, India',
          skills: skillsText ? [skillsText] : [],
          description,
          apply_link,
        } as ExtractedCompanyCareerJob;
      } catch {
        return null;
      }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (pblTransport) {
    const listing = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!listing.ok) throw new Error(`Official careers page returned ${listing.status}`);
    const html = await listing.text();
    const candidates = parseZohoRecruitListingJobs(html).filter((row) => {
      const id = String(row.id || '').trim();
      const city = String(row.City || '').trim();
      const country = String(row.Country || '').trim();
      return /^\d+$/.test(id)
        && row.Publish !== false
        && row.Is_Locked !== true
        && (!country || /^india$/i.test(country))
        && /\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(city);
    });
    const jobs: ExtractedCompanyCareerJob[] = [];
    for (let i = 0; i < candidates.length; i += 5) {
      const batch = await Promise.all(candidates.slice(i, i + 5).map(async (row) => {
        try {
          const id = String(row.id).trim();
          const apply_link = `https://jobs.pbltransport.co.in/jobs/Careers/${id}`;
          const response = await fetch(apply_link, { signal: AbortSignal.timeout(15000) });
          if (!response.ok) return null;
          const detail = await response.text();
          const jsonMatch = detail.match(/var jobs = JSON\.parse\('([\s\S]*?)'\);\s*\r?\n/);
          if (!jsonMatch) return null;
          const parsed = JSON.parse(decodeJsSingleQuotedJson(jsonMatch[1]));
          const record = Array.isArray(parsed) ? parsed[0] : null;
          if (!record || String(record.id || '') !== id || record.Publish === false || record.Is_Locked === true) return null;
          const city = String(record.City || '').trim();
          const title = String(record.Posting_Title || '').trim();
          const description = htmlToCleanMarkdown(String(record.Job_Description || ''), apply_link).slice(0, 20000);
          if (!/\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(city) || !title || description.length < 80) return null;
          const rawSalary = String(record.Salary || '').trim();
          return {
            title,
            company,
            location: 'Visakhapatnam, Andhra Pradesh, India',
            job_type: String(record.Job_Type || '').trim() || undefined,
            experience: String(record.Work_Experience || '').trim() || undefined,
            salary: rawSalary && !/^not disclosed$/i.test(rawSalary) ? rawSalary : undefined,
            description,
            apply_link,
          } as ExtractedCompanyCareerJob;
        } catch {
          return null;
        }
      }));
      jobs.push(...batch.filter((job): job is ExtractedCompanyCareerJob => job !== null));
    }
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (inventrax) {
    const listing = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!listing.ok) throw new Error(`Official careers page returned ${listing.status}`);
    const html = await listing.text();
    const ids = [...new Set([...html.matchAll(/<a href="\/hiring\/(\d+)" class="job-card\b/g)].map((match) => match[1]))];
    const jobs = (await Promise.all(ids.map(async (id) => {
      try {
        const link = `https://pms.inventrax.com/hiring/${id}`;
        const response = await fetch(link, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) return null;
        const detail = await response.text();
        if (/Deadline passed/i.test(detail) || !detail.includes(`href="/hiring/${id}/apply"`)) return null;
        const title = htmlToCleanMarkdown(detail.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '', link);
        const header = detail.split('<!-- About Role -->')[0];
        const city = header.match(/data-lucide="map-pin"[^>]*><\/i>\s*([^<]+)/i)?.[1]?.trim();
        const content = detail.match(/<!-- About Role -->[\s\S]*?<div class="prose[^"']*rich-content">([\s\S]*?)<\/div>/i)?.[1] || '';
        const description = htmlToCleanMarkdown(content, link);
        if (!/^vishakapatnam$/i.test(city || '') || !title || description.length < 80) return null;
        return { title, company, location: 'Visakhapatnam, Andhra Pradesh, India', description, apply_link: `${link}/apply` } as ExtractedCompanyCareerJob;
      } catch { return null; }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (sriTech) {
    const listing = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!listing.ok) throw new Error(`Official careers page returned ${listing.status}`);
    const html = await listing.text();
    const detailUrls = [...new Set([...html.matchAll(/href=["'](https:\/\/sritechsolutions\.com\/jobs\/[^"']+)["']/gi)].map((m) => m[1]))];
    const jobs = (await Promise.all(detailUrls.map(async (link) => {
      try {
        const response = await fetch(link, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) return null;
        const detail = await response.text();
        const rawTitle = detail.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '';
        const cleanTitle = htmlToCleanMarkdown(rawTitle, link)
          .replace(/\s*–\s*Apply Now/i, '')
          .replace(/\s*&#8211;\s*Apply.*/i, '')
          .replace(/\s*\|\s*Apply Now/i, '')
          .trim();
        const content = detail.match(/<div\b[^>]*class=["'][^"']*entry-content[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || '';
        const description = htmlToCleanMarkdown(content, link);
        const isVizag = /\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(rawTitle) ||
          (/\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(link) && !/\b(hyderabad|bangalore|bengaluru|chennai|pune|mumbai|delhi|noida|gurgaon|usa|tampa)\b/i.test(rawTitle));
        if (!isVizag || !cleanTitle || description.length < 80) return null;
        return {
          title: cleanTitle,
          company,
          location: 'Visakhapatnam, Andhra Pradesh, India',
          description,
          apply_link: link,
        } as ExtractedCompanyCareerJob;
      } catch {
        return null;
      }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (varex) {
    const site = 'https://vareximaging.wd103.myworkdayjobs.com';
    const api = `${site}/wday/cxs/vareximaging/External_Career_Site`;
    const search = await fetch(`${api}/jobs`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appliedFacets: { locations: ['6dd16ee3ba301001dd775f79921c0000'] }, limit: 20, offset: 0, searchText: '' }),
      signal: AbortSignal.timeout(20000),
    });
    if (!search.ok) throw new Error(`Official careers API returned ${search.status}`);
    const payload = await search.json();
    const rows = (Array.isArray(payload.jobPostings) ? payload.jobPostings : []).filter((row: Record<string, unknown>) =>
      /^\/job\/Visakhapatnam\/[^/]+_R\d+$/.test(String(row.externalPath || '')) && /^visakhapatnam$/i.test(String(row.locationsText || '')));
    const jobs = (await Promise.all(rows.map(async (row: Record<string, unknown>) => {
      try {
        const path = String(row.externalPath);
        const response = await fetch(`${api}${path}`, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) return null;
        const detail = await response.json();
        const info = detail.jobPostingInfo || {};
        const applyLink = String(info.externalUrl || '');
        const description = htmlToCleanMarkdown(String(info.jobDescription || ''), applyLink).slice(0, 20000);
        if (info.canApply !== true || info.posted !== true || !/^visakhapatnam$/i.test(String(info.location || '')) || info.country?.descriptor !== 'India') return null;
        if (!/^R\d+$/.test(String(info.jobReqId || '')) || !path.endsWith(`_${info.jobReqId}`) || !String(info.title || '').trim() || description.length < 80) return null;
        if (applyLink !== `${site}/External_Career_Site${path}`) return null;
        return { title: String(info.title), company, location: 'Visakhapatnam, Andhra Pradesh, India', job_type: String(info.timeType || 'Full-Time'), description, apply_link: applyLink } as ExtractedCompanyCareerJob;
      } catch { return null; }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (drReddy || medfar || rotork || swiggy) {
    const employer = swiggy ? 'SWIGGY' : rotork ? 'Rotork1' : medfar ? 'Medfar' : 'DrReddysLaboratoriesLimited';
    const search = await fetch(`https://api.smartrecruiters.com/v1/companies/${employer}/postings?q=Visakhapatnam&limit=100`, { signal: AbortSignal.timeout(20000) });
    if (!search.ok) throw new Error(`Official careers API returned ${search.status}`);
    const payload = await search.json();
    const rows = (Array.isArray(payload.content) ? payload.content : []).filter((row: Record<string, unknown>) => {
      const location = row.location as { city?: string; country?: string } | undefined;
      return /^visakhapatnam$/i.test(location?.city || '') && /^in$/i.test(location?.country || '');
    });
    const jobs: ExtractedCompanyCareerJob[] = [];
    for (let i = 0; i < rows.length; i += 5) {
      const batch = await Promise.all(rows.slice(i, i + 5).map(async (row: Record<string, unknown>) => {
        try {
          const response = await fetch(`https://api.smartrecruiters.com/v1/companies/${employer}/postings/${row.id}`, { signal: AbortSignal.timeout(15000) });
          if (!response.ok) return null;
          const posting = await response.json();
          if (posting.company?.identifier !== employer || !/^visakhapatnam$/i.test(posting.location?.city || '') || !/^in$/i.test(posting.location?.country || '')) return null;
          const applyUrl = String(posting.postingUrl || '');
          if (!/^\d+$/.test(String(posting.id || '')) || !applyUrl.startsWith(`https://jobs.smartrecruiters.com/${employer}/${posting.id}-`)) return null;
          const description = Object.values(posting.jobAd?.sections || {}).map((section) => htmlToCleanMarkdown((section as { text?: string }).text || '', url)).join('\n\n');
          if (!posting.name || description.length < 80) return null;
          const releasedMs = posting.releasedDate ? Date.parse(String(posting.releasedDate)) : NaN;
          const posted_at = Number.isFinite(releasedMs) ? new Date(releasedMs).toISOString() : undefined;
          const category = String(posting.function?.label || posting.department?.label || '').trim() || undefined;
          const rawJobType = String(posting.typeOfEmployment?.label || '').trim();
          const job_type = rawJobType ? (/full[- ]?time/i.test(rawJobType) ? 'Full-Time' : rawJobType) : undefined;
          const rawExp = String(posting.experienceLevel?.label || '').trim();
          const experience = rawExp && !/^not applicable$/i.test(rawExp) ? rawExp : undefined;
          return {
            title: String(posting.name),
            company,
            location: 'Visakhapatnam, Andhra Pradesh, India',
            ...(category ? { category } : {}),
            ...(job_type ? { job_type } : {}),
            ...(experience ? { experience } : {}),
            ...(posted_at ? { posted_at } : {}),
            description,
            apply_link: applyUrl,
          } as ExtractedCompanyCareerJob;
        } catch { return null; }
      }));
      jobs.push(...batch.filter((job): job is ExtractedCompanyCareerJob => job !== null));
    }
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (dmart) {
    const listing = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!listing.ok) throw new Error(`Official careers page returned ${listing.status}`);
    const html = await listing.text();
    const links = [...new Set([...html.matchAll(/<a\b[^>]*class="[^"]*jobTitle-link[^"]*"[^>]*href="([^"]+)"/gi)].filter((match) => /-section-location-value">\s*Visakhapatnam, Andhra Pradesh/i.test(html.slice(match.index, match.index + 1800))).map((match) => new URL(match[1], url).href).filter((link) => /^https:\/\/careers\.dmartindia\.com\/ASL\/job\/[^/]+\/\d+\/$/.test(link)))];
    const jobs: (ExtractedCompanyCareerJob | null)[] = [];
    for (let i = 0; i < links.length; i += 3) jobs.push(...await Promise.all(links.slice(i, i + 3).map(async (link) => {
      try {
      const response = await fetch(link, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) return null;
      const detail = await response.text();
      const location = detail.match(/<span class="jobGeoLocation">\s*([^<]+)/i)?.[1]?.trim();
      const title = detail.match(/<h1 id="job-title"[^>]*>([^<]+)/i)?.[1]?.trim();
      const deadline = detail.match(/<meta itemprop="validThrough" content="([^"]+)"/i)?.[1];
      const employer = detail.match(/<meta itemprop="hiringOrganization" content="([^"]+)"/i)?.[1];
      const rawDescription = detail.match(/<span itemprop="description" class="jobdescription">([\s\S]*?)<\/span>/i)?.[1] || '';
      const description = htmlToCleanMarkdown(rawDescription, link);
      if (!/^Visakhapatnam, Andhra Pradesh$/i.test(location || '') || !title || employer !== 'avenuesupe' || !deadline || new Date(deadline).getTime() <= Date.now() || description.length < 80) return null;
      return { title, company, location: 'Visakhapatnam, Andhra Pradesh, India', description, apply_link: link } as ExtractedCompanyCareerJob;
      } catch { return null; }
    })));
    const verified = jobs.filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs: verified }), structuredJobs: verified, count: verified.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (growww) {
    const listing = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!listing.ok) throw new Error(`Official careers page returned ${listing.status}`);
    const html = await listing.text();
    const itemList = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((match) => {
      try { const data = JSON.parse(match[1]); return data['@type'] === 'ItemList' ? [data] : []; } catch { return []; }
    })[0];
    const links = (itemList?.itemListElement || []).map((item: { url?: string }) => item.url).filter((link: string) => /^https:\/\/growwwtech\.com\/careers\/[a-z0-9-]+$/.test(link));
    const jobs = await Promise.all(links.map(async (link: string) => {
      const response = await fetch(link, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) return null;
      const detail = await response.text();
      const posting = [...detail.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((match) => {
        try { const data = JSON.parse(match[1]); return data['@type'] === 'JobPosting' ? [data] : []; } catch { return []; }
      })[0];
      if (!posting || posting.hiringOrganization?.name !== 'Growww Tech' || posting.jobLocation?.address?.addressLocality !== 'Visakhapatnam' || !posting.title || new Date(posting.validThrough).getTime() < Date.now()) return null;
      const description = htmlToCleanMarkdown(posting.description || '', link);
      if (description.length < 80) return null;
      return { title: posting.title, company, location: 'Visakhapatnam, Andhra Pradesh, India', job_type: posting.employmentType, description, apply_link: link } as ExtractedCompanyCareerJob;
    }));
    const verified = jobs.filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs: verified }), structuredJobs: verified, count: verified.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (hm) {
    const search = await fetch('https://api.smartrecruiters.com/v1/companies/HMGroup/postings?q=Vishakhapatnam', { signal: AbortSignal.timeout(20000) });
    if (!search.ok) throw new Error(`Official careers API returned ${search.status}`);
    const payload = await search.json();
    const rows = (Array.isArray(payload.content) ? payload.content : []).filter((posting: Record<string, unknown>) => {
      const location = posting.location as { city?: string } | undefined;
      return /\b(vishakhapatnam|visakhapatnam|vizag)\b/i.test(location?.city || '');
    });
    const jobs = (await Promise.all(rows.map(async (row: Record<string, unknown>) => {
      try {
        const response = await fetch(`https://api.smartrecruiters.com/v1/companies/HMGroup/postings/${row.id}`, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) return null;
        const posting = await response.json();
        if (posting.company?.identifier !== 'HMGroup' || !/\b(vishakhapatnam|visakhapatnam|vizag)\b/i.test(posting.location?.city || '')) return null;
        const description = Object.values(posting.jobAd?.sections || {}).map((section) => htmlToCleanMarkdown((section as { text?: string }).text || '', url)).join('\n\n');
        if (!posting.name || description.length < 80) return null;
        const applyUrl = String(posting.postingUrl || '');
        if (!applyUrl.startsWith(`https://jobs.smartrecruiters.com/HMGroup/${posting.id}`)) return null;
        return {
          title: String(posting.name), company, location: String(posting.location.fullLocation || posting.location.city), description,
          apply_link: applyUrl,
        } as ExtractedCompanyCareerJob;
      } catch { return null; }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (radisson) {
    const search = await fetch('https://api.smartrecruiters.com/v1/companies/RHG/postings?q=Visakhapatnam', { signal: AbortSignal.timeout(20000) });
    if (!search.ok) throw new Error(`Official careers API returned ${search.status}`);
    const payload = await search.json();
    const rows = (Array.isArray(payload.content) ? payload.content : []).filter((posting: Record<string, unknown>) => {
      const location = posting.location as { city?: string } | undefined;
      return /^visakhapatnam$/i.test(location?.city || '');
    });
    const jobs = (await Promise.all(rows.map(async (row: Record<string, unknown>) => {
      try {
        const response = await fetch(`https://api.smartrecruiters.com/v1/companies/RHG/postings/${row.id}`, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) return null;
        const posting = await response.json();
        if (posting.company?.identifier !== 'RHG' || !/^visakhapatnam$/i.test(posting.location?.city || '')) return null;
        const description = Object.values(posting.jobAd?.sections || {}).map((section) => htmlToCleanMarkdown((section as { text?: string }).text || '', url)).join('\n\n');
        const applyUrl = String(posting.postingUrl || '');
        if (!posting.name || description.length < 80 || !applyUrl.startsWith(`https://jobs.smartrecruiters.com/RHG/${posting.id}`)) return null;
        return {
          title: String(posting.name), company,
          location: String(posting.location.fullLocation || 'Visakhapatnam, Andhra Pradesh, India'),
          description, apply_link: applyUrl,
        } as ExtractedCompanyCareerJob;
      } catch { return null; }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (wipro) {
    const search = await fetch('https://careers.wipro.com/services/recruiting/v1/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keywords: '', locale: 'en_US', location: 'Visakhapatnam', pageNumber: 0, sortBy: 'recent' }),
      signal: AbortSignal.timeout(20000),
    });
    if (!search.ok) throw new Error(`Official careers API returned ${search.status}`);
    const payload = await search.json();
    const rows = (Array.isArray(payload.jobSearchResult) ? payload.jobSearchResult : []).flatMap((item: Record<string, unknown>) => {
      const response = item.response as Record<string, unknown> | undefined;
      const cities = Array.isArray(response?.sfstd_jobLocation_obj) ? response.sfstd_jobLocation_obj.map(String) : [];
      const countries = Array.isArray(response?.jobLocationCountry) ? response.jobLocationCountry.map(String) : [];
      const endDate = Date.parse(String(response?.unifiedStandardEnd || ''));
      if (!cities.some((city) => /^visakhapatnam$/i.test(city)) || !countries.some((country) => /^india$/i.test(country))) return [];
      if (Number.isFinite(endDate) && endDate < Date.now()) return [];
      return [response!];
    });
    const jobs = (await Promise.all(rows.map(async (row: Record<string, unknown>) => {
      try {
        const id = String(row.id || '');
        const title = String(row.unifiedStandardTitle || '').trim();
        const urlTitle = String(row.unifiedUrlTitle || '');
        if (!/^\d+$/.test(id) || !title || !/^[A-Za-z0-9%._~-]+$/.test(urlTitle)) return null;
        const apply_link = `https://careers.wipro.com/job/${urlTitle}/${id}-en_US/`;
        const response = await fetch(apply_link, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) return null;
        const detail = await response.text();
        const description = [...detail.matchAll(/<span\b[^>]*itemprop=["']description["'][^>]*>([\s\S]*?)<\/span>\s*<\/div>/gi)]
          .map((match) => htmlToCleanMarkdown(match[1], apply_link))
          .filter((section) => section.length >= 40)
          .join('\n\n')
          .slice(0, 20000);
        if (description.length < 80 || !/\bvisakhapatnam\b/i.test(detail)) return null;
        return {
          title,
          company,
          location: 'Visakhapatnam, Andhra Pradesh, India',
          category: Array.isArray(row.custRMKMappingPicklist) ? String(row.custRMKMappingPicklist[0] || '') : '',
          description,
          apply_link,
        } as ExtractedCompanyCareerJob;
      } catch { return null; }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (concentrix) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`Official careers search returned ${response.status}`);
    const html = await response.text();
    const rawPayload = html.match(/<script\b[^>]*id=["']jobsData["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
    if (!rawPayload) throw new Error('Official careers search did not include its job data');
    const payload = JSON.parse(rawPayload);
    const jobs = (Array.isArray(payload.data) ? payload.data : []).flatMap((posting: Record<string, unknown>) => {
      const workday = posting.workday_job_requisition_data as Record<string, unknown> | undefined;
      const status = workday?.status as { id?: string } | undefined;
      const employer = workday?.company as { descriptor?: string } | undefined;
      const id = String(posting.ats_external_id || '');
      const title = String(posting.job_title || '').trim();
      if (!/^visakhapatnam$/i.test(String(posting.city || '')) || !/^india$/i.test(String(posting.country || ''))) return [];
      if (status?.id !== 'OPEN' || !/^Concentrix\b/i.test(employer?.descriptor || '') || posting.allow_applications !== '1' || posting.publish_on_job_listing !== '1') return [];
      if (!/^R\d+$/.test(id) || !title) return [];
      const applyLink = String(posting.apply_url || '');
      let parsedApply: URL;
      try { parsedApply = new URL(applyLink); } catch { return []; }
      if (parsedApply.hostname !== 'cnx.wd1.myworkdayjobs.com' || !parsedApply.pathname.startsWith('/external_global/job/') || !parsedApply.pathname.endsWith('/apply') || !parsedApply.pathname.includes(`_${id}/`)) return [];
      const description = htmlToCleanMarkdown(String(posting.long_description || ''), url).slice(0, 20000);
      if (description.length < 80) return [];
      return [{
        title,
        company,
        location: 'Visakhapatnam, Andhra Pradesh, India',
        category: String(posting.job_category || ''),
        job_type: String(posting.job_type || ''),
        description,
        apply_link: applyLink,
      } as ExtractedCompanyCareerJob];
    });
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (cushman) {
    const search = await fetch('https://cw.wd1.myworkdayjobs.com/wday/cxs/cw/External/jobs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
      body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: 'Vizag' }),
      signal: AbortSignal.timeout(20000),
    });
    if (!search.ok) throw new Error(`Official careers API returned ${search.status}`);
    const payload = await search.json();
    const rows = (Array.isArray(payload.jobPostings) ? payload.jobPostings : []).filter((posting: Record<string, unknown>) => {
      const path = String(posting.externalPath || '');
      const title = String(posting.title || '');
      return path.startsWith('/job/') && (/\b(vizag|visakhapatnam)\b/i.test(title) || /R\d+/.test(path));
    });
    const jobs = (await Promise.all(rows.map(async (row: Record<string, unknown>) => {
      try {
        const path = String(row.externalPath || '');
        const detailRes = await fetch(`https://cw.wd1.myworkdayjobs.com/wday/cxs/cw/External${path}`, {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          },
          signal: AbortSignal.timeout(15000),
        });
        if (!detailRes.ok) return null;
        const detailData = await detailRes.json();
        const info = (detailData.jobPostingInfo || {}) as Record<string, unknown>;
        if (info.canApply !== true) return null;
        const title = String(info.title || row.title || '').trim();
        const rawDesc = String(info.jobDescription || '');
        const applyLink = String(info.externalUrl || `https://cw.wd1.myworkdayjobs.com/External${path}`);
        const description = htmlToCleanMarkdown(rawDesc, applyLink).slice(0, 20000);
        const reqId = String(info.jobReqId || (Array.isArray(row.bulletFields) ? row.bulletFields[0] : '') || '');
        const isVizagRole = /\b(vizag|visakhapatnam)\b/i.test(`${title} ${info.location || ''} ${description}`);
        if (!title || !isVizagRole || description.length < 80 || !/^R\d+$/.test(reqId)) return null;
        return {
          title,
          company,
          location: 'Visakhapatnam, Andhra Pradesh, India',
          job_type: String(info.timeType || 'Full-Time'),
          description,
          apply_link: applyLink,
        } as ExtractedCompanyCareerJob;
      } catch { return null; }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (creditSaison) {
    const search = await fetch('https://saison.wd102.myworkdayjobs.com/wday/cxs/saison/Credit_Saison_India/jobs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
      body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: 'Visakhapatnam' }),
      signal: AbortSignal.timeout(20000),
    });
    if (!search.ok) throw new Error(`Official careers API returned ${search.status}`);
    const payload = await search.json();
    const rows = (Array.isArray(payload.jobPostings) ? payload.jobPostings : []).filter((posting: Record<string, unknown>) => {
      const path = String(posting.externalPath || '');
      return path.startsWith('/job/');
    });
    const jobs = (await Promise.all(rows.map(async (row: Record<string, unknown>) => {
      try {
        const path = String(row.externalPath || '');
        const detailRes = await fetch(`https://saison.wd102.myworkdayjobs.com/wday/cxs/saison/Credit_Saison_India${path}`, {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          },
          signal: AbortSignal.timeout(15000),
        });
        if (!detailRes.ok) return null;
        const detailData = await detailRes.json();
        const info = (detailData.jobPostingInfo || {}) as Record<string, unknown>;
        if (info.canApply !== true) return null;
        const title = String(info.title || row.title || '').trim();
        const rawDesc = String(info.jobDescription || '');
        const applyLink = String(info.externalUrl || `https://saison.wd102.myworkdayjobs.com/Credit_Saison_India${path}`);
        const description = htmlToCleanMarkdown(rawDesc, applyLink).slice(0, 20000);
        const reqId = String(info.jobReqId || (Array.isArray(row.bulletFields) ? row.bulletFields[0] : '') || '');
        const allLocations = [info.location, ...(Array.isArray(info.additionalLocations) ? info.additionalLocations : [])].filter(Boolean).map(String);
        const isVizagRole = allLocations.some((loc) => /\b(visakhapatnam|vishakhapatnam|vizag|ankapalli|anakapalle)\b/i.test(loc)) || /\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(`${title} ${description}`);
        if (!title || !isVizagRole || description.length < 80 || !/^REQ-\d+$/i.test(reqId)) return null;
        return {
          title,
          company,
          location: 'Visakhapatnam, Andhra Pradesh, India',
          category: 'Banking & Finance',
          job_type: String(info.timeType || 'Full-Time'),
          description,
          apply_link: applyLink,
        } as ExtractedCompanyCareerJob;
      } catch { return null; }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (sailsSoftware) {
    const fd = new FormData();
    fd.append('domain', 'careers.sailssoftware.com');
    fd.append('companyId', 'MTYyMzI=');
    fd.append('filterCri', JSON.stringify({ paginationStartNo: 0, selectedCall: 'sort', sortCriteria: { name: 'modifiedDate', isAscending: false }, anyOfTheseWords: '' }));
    const searchRes = await fetch('https://public.zwayam.com/jobs/search', {
      method: 'POST',
      headers: { 'User-Agent': 'Mozilla/5.0', Origin: 'https://careers.sailssoftware.com', Referer: 'https://careers.sailssoftware.com/' },
      body: fd,
      signal: AbortSignal.timeout(20000),
    });
    if (!searchRes.ok) throw new Error(`Official careers API returned ${searchRes.status}`);
    const payload = await searchRes.json();
    const rawJobs = (payload.data?.data || []).map((j: { _source: Record<string, unknown> }) => j._source);
    const vizagJobs = rawJobs.filter((j: Record<string, unknown>) => /\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(`${j.location || ''} ${j.locationSeparatedbySlash || ''} ${j.city || ''}`));
    const jobs = (await Promise.all(vizagJobs.map(async (j: Record<string, unknown>) => {
      try {
        const detailRes = await fetch('https://public.zwayam.com/jobs-service/v1/jobs/careersite', {
          method: 'POST',
          headers: { 'User-Agent': 'Mozilla/5.0', 'Content-Type': 'application/json', Origin: 'https://careers.sailssoftware.com', Referer: 'https://careers.sailssoftware.com/' },
          body: JSON.stringify({ jobUrl: j.jobUrl, companyID: 'MTYyMzI=', domain: 'careers.sailssoftware.com' }),
          signal: AbortSignal.timeout(15000),
        });
        if (!detailRes.ok) return null;
        const d = await detailRes.json();
        const description = htmlToCleanMarkdown(String(d.longDescription || d.shortDescription || ''), url).slice(0, 20000);
        if (!d.jobTitle || description.length < 80) return null;
        const apply_link = `https://careers.sailssoftware.com/sailssoftware/jobview/${j.jobUrl}`;
        const salary = d.minJobSalary && d.maxJobSalary ? `${d.minJobSalary} - ${d.maxJobSalary}` : undefined;
        return {
          title: String(d.jobTitle),
          company,
          location: String(d.location || j.location || 'Visakhapatnam, Andhra Pradesh, India'),
          description,
          salary,
          apply_link,
        } as ExtractedCompanyCareerJob;
      } catch { return null; }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (paytm) {
    const response = await fetch('https://api.lever.co/v0/postings/paytm?mode=json', { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`Official careers API returned ${response.status}`);
    const payload = await response.json();
    const jobs = (Array.isArray(payload) ? payload : []).flatMap((posting: Record<string, unknown>) => {
      const categories = posting.categories as { location?: string; commitment?: string; team?: string } | undefined;
      const location = String(categories?.location || '');
      const title = String(posting.text || '').trim();
      const id = String(posting.id || '');
      const hostedUrl = String(posting.hostedUrl || '');
      const description = String(posting.descriptionPlain || '').trim().slice(0, 20000);
      if (!/^(vizag|visakhapatnam),\s*andhra pradesh$/i.test(location) || !title || !/^[0-9a-f-]{36}$/i.test(id)) return [];
      if (hostedUrl !== `https://jobs.lever.co/paytm/${id}` || description.length < 80) return [];
      return [{
        title,
        company,
        location: 'Visakhapatnam, Andhra Pradesh, India',
        category: String(categories?.team || ''),
        job_type: String(categories?.commitment || ''),
        work_mode: String(posting.workplaceType || ''),
        description,
        apply_link: hostedUrl,
      } as ExtractedCompanyCareerJob];
    });
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  const fetchUrl = amazon ? url.replace('/en/search?', '/en/search.json?') + '&result_limit=100' : url;
  const page = await fetch(fetchUrl, { signal: AbortSignal.timeout(20000) });
  if (!page.ok) throw new Error(`Official careers search returned ${page.status}`);
  if (amazon) {
    const payload = await page.json();
    const jobs = (Array.isArray(payload.jobs) ? payload.jobs : []).flatMap((posting: Record<string, unknown>) => {
      const locations = (Array.isArray(posting.locations) ? posting.locations : []).flatMap((entry) => {
        try { return [JSON.parse(String(entry))]; } catch { return []; }
      });
      const vizagLocations = locations.filter((entry) => /\b(visakhapatnam|vishakapatnam|vizag)\b/i.test(`${entry.city || ''} ${entry.normalizedLocation || ''}`));
      if (!vizagLocations.length || !posting.title || !posting.job_path) return [];
      const description = htmlToCleanMarkdown(`${posting.description || ''}\n${posting.basic_qualifications || ''}\n${posting.preferred_qualifications || ''}`, url).slice(0, 20000);
      if (description.length < 80) return [];
      return [{
        title: String(posting.title), company,
        location: vizagLocations.map((entry) => entry.city || entry.normalizedLocation).join(', '),
        description, apply_link: new URL(String(posting.job_path), url).href,
      } as ExtractedCompanyCareerJob];
    });
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  const html = await page.text();
  if (innocito) {
    const jobs = parseInnocitoVizagJobs(html, url, company);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (shvintech) {
    const jobs = parseShvintechVizagJobs(html, url, company);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (hippoCloud) {
    const jobs = parseHippoCloudVizagJobs(html, url, company);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (miracle) {
    const detailUrls = [...new Set(
      [...html.matchAll(/href=["'](?:https:\/\/careers\.miraclesoft\.com\/)?(?:open-positions\/)?open-positions-sub\?jobId=(MSSJ\d+)[^"']*["']/gi)]
        .map((match) => `https://careers.miraclesoft.com/open-positions/open-positions-sub?jobId=${match[1]}`),
    )];
    const jobs = (await Promise.all(detailUrls.map(async (apply_link) => {
      try {
        const response = await fetch(apply_link, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) return null;
        const detail = await response.text();
        const block = [...detail.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
          .map((match) => {
            try { return JSON.parse(match[1]); } catch { return null; }
          })
          .find((item) => item?.['@type'] === 'JobTitle');
        const jobId = new URL(apply_link).searchParams.get('jobId');
        if (!block || block.ID !== jobId || !/^India-Miracle Heights$/i.test(String(block.location || ''))) return null;
        const description = htmlToCleanMarkdown(String(block.description || ''), apply_link).slice(0, 20000);
        if (!block.title || description.length < 80) return null;
        return {
          title: htmlToCleanMarkdown(String(block.title), apply_link).replace(/\s+/g, ' ').trim(),
          company,
          location: 'Miracle Heights, Visakhapatnam, Andhra Pradesh, India',
          experience: String(block.experience || '').trim(),
          description,
          apply_link,
        } as ExtractedCompanyCareerJob;
      } catch { return null; }
    }))).filter((job): job is ExtractedCompanyCareerJob => job !== null);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  if (xtglobal) {
    const marker = '<input type="hidden" value="[{&#34;Remote_Job&#34;';
    const idx = html.indexOf(marker);
    if (idx < 0) return { content: JSON.stringify({ jobs: [] }), structuredJobs: [], count: 0, resolvedUrl: url, source: 'direct_portal' as const };
    const valueStart = idx + '<input type="hidden" value="'.length;
    const endIdx = html.indexOf('}]"', valueStart);
    if (endIdx < 0) return { content: JSON.stringify({ jobs: [] }), structuredJobs: [], count: 0, resolvedUrl: url, source: 'direct_portal' as const };
    const raw = html.slice(valueStart, endIdx + 2);
    const decoded = raw.replaceAll('&#34;', '"').replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&#39;', "'");
    const records = JSON.parse(decoded);
    const vizagRecords = (Array.isArray(records) ? records : []).filter((r: Record<string, unknown>) => {
      const city = String(r.City || '');
      const desc = String(r.Job_Description || '');
      return /\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(`${city} ${desc}`);
    });
    const jobs: ExtractedCompanyCareerJob[] = vizagRecords.map((r: Record<string, unknown>) => {
      const title = String(r.Posting_Title || '');
      let location = String(r.City || 'Visakhapatnam');
      if (!/\b(visakhapatnam|vishakhapatnam|vizag)\b/i.test(location)) {
        location = `${location} / Visakhapatnam`;
      }
      const description = htmlToCleanMarkdown(String(r.Job_Description || ''), url).slice(0, 20000);
      const apply_link = `https://xtglobal.zohorecruit.in/jobs/Careers/${r.id}`;
      return { title, company, location, description, apply_link };
    }).filter((j: ExtractedCompanyCareerJob) => j.title && j.description.length >= 80);
    return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_portal' as const };
  }
  let rows = celestinfo ? [...new Set([...html.matchAll(/href=["'](https:\/\/nebula\.celestinfo\.com\/careers\/[^"'?]+)\/apply(?:\?[^"']*)?["']/gi)].map((m) => m[1]))]
    .map((apply_link) => ({ apply_link, company } as ExtractedCompanyCareerJob)) : marriott || accor ? [...new Set([...html.matchAll(/href=["'](\/[^"']*\/job\/[^"']+)["']/g)].map((m) => new URL(m[1], url).href))]
    .map((apply_link) => ({ apply_link, company } as ExtractedCompanyCareerJob)) : idfc ? parseConduentSearchJobs(html, { company, baseUrl: 'https://careers.idfcfirst.bank.in/in/en' }) : phenom ? parseConduentSearchJobs(html, { company, baseUrl: 'https://careers.phenom.com/global/en' }) : successFactors ? parseSuccessFactorsVizagJobs(html, url, company) : fluentgrid ?
    [...new Set([...html.matchAll(/href=["'](https:\/\/fluentgrid\.com\/jobs\/[^"'#]+)["']/g)].map((m) => m[1]))]
      .map((apply_link) => ({ apply_link, company } as ExtractedCompanyCareerJob)) :
    [...new Set([...html.matchAll(/href=["'](https:\/\/jobs\.smartrecruiters\.com\/WNSGlobalServices144\/[^"']+)["']/g)].map((m) => m[1]))]
      .map((apply_link) => ({ apply_link, company } as ExtractedCompanyCareerJob));
  if (successFactors) {
    const totalMatch = html.match(/Results\s*<b>\s*1\s*[?-]\s*\d+\s*<\/b>\s*of\s*<b>\s*(\d+)\s*<\/b>/i);
    const totalResults = totalMatch ? parseInt(totalMatch[1], 10) : rows.length;
    const seenApplyLinks = new Set(rows.map((r) => r.apply_link));
    const rawRowCount = (html.match(/<tr\b[^>]*class=["'][^"']*\bdata-row\b/gi) || []).length;
    const pageStep = rawRowCount || rows.length;
    if (pageStep > 0 && Number.isFinite(totalResults) && totalResults > pageStep && !parsedUrl.searchParams.has('startrow')) {
      for (let startRow = pageStep, pageCount = 1; startRow < totalResults && pageCount < 4; startRow += pageStep, pageCount += 1) {
        try {
          const nextUrl = new URL(url);
          nextUrl.searchParams.set('startrow', String(startRow));
          const nextRes = await fetch(nextUrl.toString(), { signal: AbortSignal.timeout(15000) });
          if (!nextRes.ok) break;
          const nextHtml = await nextRes.text();
          const nextRows = parseSuccessFactorsVizagJobs(nextHtml, nextUrl.toString(), company);
          if (nextRows.length === 0) break;
          for (const nextRow of nextRows) {
            if (!seenApplyLinks.has(nextRow.apply_link)) {
              seenApplyLinks.add(nextRow.apply_link);
              rows.push(nextRow);
            }
          }
        } catch { break; }
      }
    }
    rows = [...rows].sort((a, b) => {
      const ta = a.posted_at ? Date.parse(a.posted_at) : 0;
      const tb = b.posted_at ? Date.parse(b.posted_at) : 0;
      return tb - ta;
    });
  }
  const jobs: ExtractedCompanyCareerJob[] = [];
  // Bounded batches avoid overloading the employer's public site.
  for (let i = 0; i < rows.length; i += 4) {
    const batch = await Promise.all(rows.slice(i, i + 4).map(async (row) => {
      try {
        if (wns) {
          const id = new URL(row.apply_link!).pathname.split('/')[2].split('-')[0];
          if (!/^\d+$/.test(id)) return null;
          const response = await fetch(`https://api.smartrecruiters.com/v1/companies/WNSGlobalServices144/postings/${id}`, { signal: AbortSignal.timeout(15000) });
          if (!response.ok) return null;
          const posting = await response.json();
          if (posting.company?.identifier !== 'WNSGlobalServices144' || !/\b(visakhapatnam|vizag)\b/i.test(posting.location?.city || '')) return null;
          const description = Object.values(posting.jobAd?.sections || {}).map((section) => htmlToCleanMarkdown((section as { text?: string }).text || '', row.apply_link!)).join('\n\n');
          if (description.length < 80 || !posting.name) return null;
          return { ...row, title: String(posting.name), location: String(posting.location.fullLocation || posting.location.city), description };
        }
        const response = await fetch(row.apply_link!, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) return null;
        const detail = await response.text();
        let detailForMarkdown = detail;
        if (successFactors) {
          const jobDisplayMatch = detail.match(/<div\b[^>]*class=["'][^"']*\bjobDisplay(?:Shell)?\b[^"']*["'][^>]*>([\s\S]*?)(?=<div\b[^>]*(?:id=["']footer["']|class=["'][^"']*\bfooter\b)|<footer\b|$)/i);
          if (jobDisplayMatch && jobDisplayMatch[0].length > 80) {
            detailForMarkdown = jobDisplayMatch[0];
          }
          if (!row.posted_at) {
            const metaPosted = detail.match(/<meta\b[^>]*itemprop=["']datePosted["'][^>]*content=["']([^"']+)["']/i)?.[1]?.trim();
            const parsedMeta = metaPosted ? Date.parse(metaPosted) : NaN;
            if (Number.isFinite(parsedMeta)) row.posted_at = new Date(parsedMeta).toISOString();
          }
        }
        let description = htmlToCleanMarkdown(detailForMarkdown, row.apply_link!).slice(0, 20000);
        let title = row.title;
        let location = row.location;
        if (idfc || phenom) {
          const posting = embeddedCareerData(detail, 'jobDetail')?.data?.job;
          if (!posting?.description || !posting?.title) return null;
          const expiry = Date.parse(posting.expiryDate || '');
          if (Number.isFinite(expiry) && expiry < Date.now()) return null;
          title = String(posting.title);
          if (phenom) {
            if (posting.companyName && !/^Phenom\b/i.test(String(posting.companyName))) return null;
            if (posting.country && !/^india$/i.test(String(posting.country))) return null;
            row.job_type = String(posting.type || row.job_type || '').trim() || undefined;
            row.category = String(posting.category || row.category || '').trim() || undefined;
            if (Array.isArray(posting.ml_skills) && posting.ml_skills.length > 0) {
              row.skills = posting.ml_skills.map(String);
            }
          }
          location = String(posting.location || posting.city || '');
          description = htmlToCleanMarkdown(posting.description, row.apply_link!).slice(0, 20000);
        }
        if (fluentgrid || marriott || accor || celestinfo) {
          const blocks = [...detail.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
          for (const block of blocks) {
            try {
              const parsed = JSON.parse(block[1]);
              const records = Array.isArray(parsed) ? parsed : [parsed, ...(parsed['@graph'] || [])];
              const posting = records.find((item) => item['@type'] === 'JobPosting');
              if (!posting) continue;
              if (celestinfo && posting.hiringOrganization?.name !== 'Celestinfo Software Solutions') return null;
              const expiry = Date.parse(posting.validThrough || '');
              if (Number.isFinite(expiry) && expiry < Date.now()) return null;
              title = posting.title;
              const places = Array.isArray(posting.jobLocation) ? posting.jobLocation : [posting.jobLocation];
              location = places.map((place: { address?: string | { addressLocality?: string } }) => typeof place?.address === 'string' ? place.address : place?.address?.addressLocality || '').join(', ');
              description = htmlToCleanMarkdown(posting.description || '', row.apply_link!).slice(0, 20000);
            } catch { /* Unrelated/malformed schema is not vacancy evidence. */ }
          }
        }
        if (!title || !location || !/\b(visakhapatnam|vizag)\b/i.test(location) || description.length < 80) return null;
        return { ...row, title, location, description };
      } catch { return null; }
    }));
    jobs.push(...batch.filter((item): item is NonNullable<typeof item> => item !== null));
  }
  return { content: JSON.stringify({ jobs }), structuredJobs: jobs, count: jobs.length, resolvedUrl: url, source: 'direct_html' as const };
}

/** Conduent renders its verified search results from embedded Phenom data. */
export function parseConduentSearchJobs(html: string, options = { company: 'Conduent', baseUrl: 'https://careers.conduent.com/us/en' }): ExtractedCompanyCareerJob[] {
  const marker = '"eagerLoadRefineSearch":';
  const offset = html.indexOf(marker);
  if (offset < 0) return [];
  const start = offset + marker.length;
  let depth = 0, quoted = false, escaped = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) {
      try {
        const rows = JSON.parse(html.slice(start, i + 1))?.data?.jobs;
        if (!Array.isArray(rows)) return [];
        return rows.filter((row) => /^(visakhapatnam|vishakhapatnam|vizag)$/i.test(String(row.city || '')) && row.title && /^(P-)?\d+$/.test(String(row.jobId)))
          .map((row) => ({
            title: String(row.title), company: options.company,
            location: String(row.location || row.city),
            apply_link: `${options.baseUrl}/job/${row.jobId}/${String(row.title).replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
            description: String(row.descriptionTeaser || ''),
            skills: Array.isArray(row.ml_skills) ? row.ml_skills.map(String) : [],
          }));
      } catch { return []; }
    }
  }
  return [];
}

export const COMPANY_CAREERS_EXTRACT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    jobs: {
      type: 'ARRAY',
      description: 'List of open job vacancies located in or applicable to Visakhapatnam / Vizag.',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          company: { type: 'STRING' },
          location: {
            type: 'STRING',
            description: 'Visakhapatnam / Vizag or Remote (open to Vizag)',
          },
          category: { type: 'STRING' },
          job_type: {
            type: 'STRING',
            enum: ['Full-Time', 'Part-Time', 'Internship', 'Contract'],
          },
          work_mode: {
            type: 'STRING',
            enum: ['On-site', 'Remote', 'Hybrid'],
          },
          experience: { type: 'STRING' },
          is_fresher: { type: 'BOOLEAN' },
          salary: { type: 'STRING' },
          apply_link: { type: 'STRING' },
          short_description: { type: 'STRING' },
          description: { type: 'STRING' },
          responsibilities: { type: 'ARRAY', items: { type: 'STRING' } },
          eligibility: { type: 'ARRAY', items: { type: 'STRING' } },
          skills: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['title', 'apply_link'],
      },
    },
  },
  required: ['jobs'],
};

export const PARSE_RAW_TEXT_JOBS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    jobs: {
      type: 'ARRAY',
      description: 'List of distinct job vacancies extracted from the raw text.',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING', description: 'Clean job title' },
          company: { type: 'STRING', description: 'Company or hiring organization name' },
          location: { type: 'STRING', description: 'Visakhapatnam or specific locality' },
          category: { type: 'STRING', description: 'Job category' },
          job_type: {
            type: 'STRING',
            enum: ['Full-Time', 'Part-Time', 'Internship', 'Contract'],
          },
          work_mode: {
            type: 'STRING',
            enum: ['On-site', 'Remote', 'Hybrid'],
          },
          experience: { type: 'STRING', description: 'Experience requirements e.g. 0-1 Years, Fresher' },
          is_fresher: { type: 'BOOLEAN', description: 'True if freshers / 0-year can apply' },
          salary: { type: 'STRING', description: 'Salary or CTC' },
          short_description: { type: 'STRING', description: 'Concise summary' },
          description: { type: 'STRING', description: 'Comprehensive job description' },
          responsibilities: { type: 'ARRAY', items: { type: 'STRING' } },
          eligibility: { type: 'ARRAY', items: { type: 'STRING' } },
          skills: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['title'],
      },
    },
  },
  required: ['jobs'],
};

const MAX_CAREER_PAGE_CHARS = 48_000;

/**
 * Rewrite known corporate marketing career URLs to their actual ATS / Workday portal URLs.
 */
export function resolveCanonicalCareerPortalUrl(rawUrl: string, companyName = ''): string {
  const trimmed = (rawUrl || '').trim();
  const lowerUrl = trimmed.toLowerCase();
  const lowerName = (companyName || '').trim().toLowerCase();
  if (VERIFIED_VIZAG_PORTALS[lowerName]) return VERIFIED_VIZAG_PORTALS[lowerName];

  const PFIZER_DEFAULT_VIZAG_WORKDAY_URL =
    'https://pfizer.wd1.myworkdayjobs.com/PfizerCareers?locations=e2d3979e3af10195da701f58076c648f&startDate=a6e09e1f3296100014ae1d545f3c0098';

  if (
    lowerUrl.includes('pfizer.com/about/careers') ||
    lowerUrl.includes('pfizerhealthcareindiavizag.in') ||
    (lowerName.includes('pfizer') && !lowerUrl.includes('myworkdayjobs.com'))
  ) {
    return PFIZER_DEFAULT_VIZAG_WORKDAY_URL;
  }

  if (
    lowerUrl.includes('granulesindia.com/careers') ||
    (lowerName.includes('granules') && lowerUrl.includes('granulesindia.com'))
  ) {
    return 'https://careers.mygranules.com/';
  }

  if (
    lowerUrl.includes('apollohospitals.com/about-us/careers') ||
    (lowerName.includes('apollo') && lowerUrl.includes('apollohospitals.com/careers'))
  ) {
    return 'https://www.apollohospitals.com/corporate/careers/';
  }

  if (
    lowerUrl.includes('bajajfinserv.in/insights/careers') ||
    (lowerName.includes('bajaj') && lowerUrl.includes('bajajfinserv.in/careers'))
  ) {
    return 'https://www.bajajfinservmarkets.in/careers';
  }

  if (
    lowerName.includes('miracle') ||
    lowerUrl.includes('miraclesoftwaresystems.com')
  ) {
    return 'https://careers.miraclesoft.com/open-positions/';
  }

  if (
    lowerName.includes('fluentgrid') ||
    lowerUrl.includes('fluentgrid.com')
  ) {
    return 'https://fluentgrid.com/careers/';
  }

  if (
    lowerName.includes('symbiosys') ||
    lowerUrl.includes('symbiosystech.com')
  ) {
    return 'https://symbiosystech.com/';
  }

  if (
    lowerName.includes('tata consultancy') ||
    lowerName === 'tcs' ||
    lowerUrl === 'https://www.tcs.com/careers' ||
    lowerUrl === 'https://www.tcs.com/careers/'
  ) {
    return 'https://www.tcs.com/careers/india';
  }

  if (
    lowerName.includes('infosys') &&
    (lowerUrl.includes('infosys.com/careers') || !lowerUrl.includes('career.infosys.com'))
  ) {
    return 'https://career.infosys.com/joblist';
  }

  if (
    lowerName.includes('amazon') &&
    (lowerUrl === 'https://www.amazon.jobs' || lowerUrl === 'https://www.amazon.jobs/' || !lowerUrl.includes('base_query'))
  ) {
    return VERIFIED_VIZAG_PORTALS.amazon;
  }

  if (
    lowerName.includes('conduent') &&
    lowerUrl.includes('careers.conduent.com')
  ) {
    return 'https://careers.conduent.com/us/en/search-results?keywords=Visakhapatnam';
  }

  if (
    lowerName.includes('acn healthcare') ||
    lowerUrl.includes('acnhealthcare.com/careers')
  ) {
    return 'https://www.acnhealthcare.com/Careers.html';
  }

  if (
    lowerName.includes('arbhasoft') ||
    lowerUrl.includes('arbhasoft.com/careers')
  ) {
    return 'https://arbhasoft.com/career/';
  }

  if (
    lowerName.includes('celestinfo') ||
    lowerUrl.includes('celestinfo.com/careers')
  ) {
    return 'https://celestinfo.com/careers.html';
  }

  if (
    lowerName.includes('xtglobal') ||
    lowerUrl.includes('xtglobal.com') ||
    lowerUrl.includes('xtglobal.zohorecruit.in')
  ) {
    return 'https://xtglobal.zohorecruit.in/jobs/Careers';
  }

  if (
    lowerName.includes('sails software') ||
    lowerUrl.includes('sailssoftware.com')
  ) {
    return 'https://careers.sailssoftware.com/sailssoftware/';
  }

  if (
    lowerName.includes('cerebra consulting') ||
    lowerUrl.includes('cerebraconsulting.com')
  ) {
    return 'https://cerebra-consulting.com/';
  }

  if (
    lowerName.includes('credible consultancy') ||
    lowerUrl.includes('crediblejobs.in/careers')
  ) {
    return 'https://www.crediblejobs.in/p/current-openings.html';
  }

  if (
    lowerName.includes('cult fit') ||
    lowerName.includes('cult.fit') ||
    lowerUrl.includes('cult.fit/careers')
  ) {
    return 'https://careers.cult.fit/cult/';
  }

  if (
    lowerName.includes('deccan fine chemicals') ||
    lowerName.includes('deccan chemicals') ||
    lowerUrl.includes('deccanfinechemicals.com')
  ) {
    return 'https://www.deccanchemicals.com/';
  }

  if (
    lowerName.includes('homelane') ||
    lowerUrl.includes('homelane.darwinbox.in')
  ) {
    return 'https://www.homelane.com/careers';
  }

  if (
    lowerName.includes('cloudxtreme') ||
    lowerUrl.includes('cloudxtreme.com/careers')
  ) {
    return 'https://cloudxtreme.com/join-us/';
  }

  if (
    lowerName.includes('edge 3d') ||
    lowerUrl.includes('edge3d.in')
  ) {
    return 'https://www.edge3d.io/';
  }

  if (
    lowerName.includes('eprosoft') ||
    lowerUrl.includes('eprosoft.com/careers')
  ) {
    return 'https://www.eprosoft.com/';
  }

  if (
    lowerName.includes('growsin') ||
    lowerUrl.includes('growsin.com/careers')
  ) {
    return 'https://growsin.com/';
  }

  if (
    lowerName.includes('niyukti') ||
    lowerUrl.includes('niyukti.com')
  ) {
    return 'https://niyukti.ai/';
  }

  if (
    lowerName.includes('onliest') ||
    lowerUrl.includes('onliestllc.com')
  ) {
    return 'https://www.shop-onliest.com/';
  }

  if (
    lowerName.includes('sitaram motors') ||
    lowerUrl.includes('sitarammotors.royalenfield.com')
  ) {
    return 'https://www.sitarammotors.com/';
  }

  if (
    lowerName.includes('skillventory') ||
    lowerUrl.includes('skillventory.com/careers')
  ) {
    return 'https://jobs.skillventory.com/';
  }

  if (
    lowerName.includes('sri tech') ||
    lowerUrl.includes('sritechsolutions.com/careers')
  ) {
    return 'https://sritechsolutions.com/job-openings/?job__location_spec=visakhapatnam';
  }

  if (
    lowerName.includes('synstack') ||
    lowerUrl.includes('synstack.in')
  ) {
    return 'https://www.synstacktech.com/';
  }

  if (
    lowerName.includes('teks academy') ||
    lowerUrl.includes('teksacademy.com/contact-us')
  ) {
    return 'https://teksacademy.com/';
  }

  if (
    lowerName.includes('sims college') ||
    lowerUrl.includes('simsvizag.com/contact-us')
  ) {
    return 'http://www.simsvizag.com/career';
  }

  if (
    lowerName.includes('tekwissen') ||
    lowerUrl.includes('tekwissen.com/careers')
  ) {
    return 'https://tekwissen.com/career/india/';
  }

  if (
    lowerName.includes('tilicho labs') ||
    lowerUrl.includes('tilicholabs.com/careers')
  ) {
    return 'https://www.tilicholabs.com/';
  }

  if (
    lowerName.includes('transasia') ||
    lowerUrl.includes('erbamannheim.com')
  ) {
    return 'https://transasia.co.in/';
  }

  if (
    lowerName.includes('urc construction') ||
    lowerUrl.includes('urcc.in')
  ) {
    return 'https://www.urcindia.com/';
  }

  if (
    lowerName.includes('winspire tech') ||
    lowerUrl.includes('winspiretech.com')
  ) {
    return 'https://winspiretech.co/careers/';
  }

  if (
    lowerName.includes('cushman') ||
    lowerUrl.includes('cushmanwakefield.com') ||
    lowerUrl.includes('cw.wd1.myworkdayjobs.com')
  ) {
    return 'https://cw.wd1.myworkdayjobs.com/External?q=Vizag';
  }

  if (
    lowerName.includes('credit saison') ||
    lowerUrl.includes('creditsaison.in') ||
    lowerUrl.includes('saison.wd102.myworkdayjobs.com')
  ) {
    return 'https://saison.wd102.myworkdayjobs.com/Credit_Saison_India?q=Visakhapatnam';
  }

  if (
    lowerName.includes('phenom') ||
    lowerUrl.includes('phenom.com/careers') ||
    lowerUrl.includes('careers.phenom.com') ||
    lowerUrl.includes('careers.phenompeople.com')
  ) {
    return VERIFIED_VIZAG_PORTALS.phenom;
  }

  if (
    lowerName === 'siemens' ||
    lowerName === 'siemens limited' ||
    lowerUrl.includes('siemens.com/careers') ||
    lowerUrl.includes('jobs.siemens.com')
  ) {
    return VERIFIED_VIZAG_PORTALS.siemens;
  }

  if (
    lowerName === 'shvintech' ||
    lowerName === 'shvintech india' ||
    lowerUrl.includes('shvintech.com/careers')
  ) {
    return VERIFIED_VIZAG_PORTALS['shvintech india'];
  }

  if (
    lowerName.includes('hippo cloud') ||
    lowerName.includes('hippocloud') ||
    lowerUrl.includes('hippoclouds.com/careers') ||
    lowerUrl.includes('hippocloudtechnologies.com')
  ) {
    return VERIFIED_VIZAG_PORTALS['hippo cloud technologies'];
  }

  if (
    lowerName === 'swiggy' ||
    lowerUrl.includes('careers.swiggy.in') ||
    lowerUrl.includes('smartrecruiters.com/swiggy')
  ) {
    return VERIFIED_VIZAG_PORTALS.swiggy;
  }

  return trimmed;
}

/**
 * Parse a Workday career site URL (`https://<tenant>.wd1.myworkdayjobs.com/<site>`)
 * into its CXS JSON API endpoints and extract any applied facets/filters from query parameters.
 */
export function parseWorkdayPortalUrl(
  rawUrl: string,
): {
  origin: string;
  tenant: string;
  site: string;
  jobsApiUrl: string;
  appliedFacetsFromUrl: Record<string, string[]>;
  searchTextFromUrl: string;
} | null {
  try {
    const u = new URL(rawUrl);
    const hostMatch = u.hostname.match(/^([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com$/i);
    if (!hostMatch) return null;

    const tenant = hostMatch[1];
    const segments = u.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);

    // Strip optional locale prefix such as en-US or en-GB
    const cleanedSegments =
      segments.length > 1 && /^[a-z]{2}(-[a-z]{2})?$/i.test(segments[0])
        ? segments.slice(1)
        : segments;

    const site = cleanedSegments[0] || 'Careers';

    const appliedFacetsFromUrl: Record<string, string[]> = {};
    for (const [key, val] of u.searchParams.entries()) {
      if (['q', 'searchText', 'keyword'].includes(key)) {
        continue;
      }
      if (!appliedFacetsFromUrl[key]) {
        appliedFacetsFromUrl[key] = [];
      }
      if (!appliedFacetsFromUrl[key].includes(val)) {
        appliedFacetsFromUrl[key].push(val);
      }
    }
    const searchTextFromUrl = u.searchParams.get('q') || u.searchParams.get('searchText') || '';

    return {
      origin: u.origin,
      tenant,
      site,
      jobsApiUrl: `${u.origin}/wday/cxs/${tenant}/${site}/jobs`,
      appliedFacetsFromUrl,
      searchTextFromUrl,
    };
  } catch {
    return null;
  }
}

type WorkdayListPosting = {
  title?: string;
  externalPath?: string;
  locationsText?: string;
  postedOn?: string;
  bulletFields?: string[];
};

function isOldWorkdayPosting(postedOn: string | undefined): boolean {
  return /30\+\s*days/i.test(String(postedOn || ''));
}

function extractListUnderHeading(html: string, headingPattern: RegExp): string[] {
  if (!html) return [];
  const match = html.search(headingPattern);
  if (match === -1) return [];
  const afterHeading = html.slice(match);
  const ulMatch = afterHeading.match(/<ul\b[^>]*>([\s\S]*?)<\/ul>/i);
  if (!ulMatch) return [];
  const items: string[] = [];
  const liMatches = ulMatch[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi);
  for (const m of liMatches) {
    const text = m[1]
      .replace(/<[^>]+>/g, '')
      .replace(/&#\d+;/g, '')
      .replace(/&[a-z]+;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length > 5 && text.length < 300) {
      items.push(text);
    }
  }
  return items.slice(0, 8);
}

/**
 * Native Workday CXS JSON API scraper for `*.myworkdayjobs.com` portals (e.g. Pfizer).
 * Queries Vizag / Visakhapatnam openings directly and fetches their full job descriptions.
 */
export async function scrapeWorkdayCareerPortal(
  portalUrl: string,
): Promise<{ content: string; count: number; structuredJobs?: ExtractedCompanyCareerJob[] } | null> {
  const parsed = parseWorkdayPortalUrl(portalUrl);
  if (!parsed) return null;

  let allPostings: WorkdayListPosting[] = [];

  // Strategy A: If the URL has appliedFacets (such as locations=... or startDate=...), query with them directly
  const hasUrlFacets = Object.keys(parsed.appliedFacetsFromUrl).length > 0;
  if (hasUrlFacets) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch(parsed.jobsApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
        body: JSON.stringify({
          appliedFacets: parsed.appliedFacetsFromUrl,
          limit: 20,
          offset: 0,
          searchText: parsed.searchTextFromUrl,
        }),
        signal: controller.signal,
      });

      if (res.ok) {
        const data = await res.json();
        const postings = Array.isArray(data?.jobPostings) ? data.jobPostings : [];
        if (postings.length > 0) {
          allPostings = postings;
        }
      }
    } catch {
      /* ignore and fall through */
    } finally {
      clearTimeout(timer);
    }
  }

  // Strategy B: If no postings found or no URL facets, search with location keywords
  if (allPostings.length === 0) {
    const searchTerms = ['Vizag', 'Visakhapatnam'];
    for (const term of searchTerms) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15_000);
      try {
        const res = await fetch(parsed.jobsApiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          },
          body: JSON.stringify({
            appliedFacets: {},
            limit: 20,
            offset: 0,
            searchText: term,
          }),
          signal: controller.signal,
        });

        if (res.ok) {
          const data = await res.json();
          const postings = Array.isArray(data?.jobPostings) ? data.jobPostings : [];
          if (postings.length > 0) {
            allPostings = postings;
            break;
          }
        }
      } catch {
        /* ignore and try next search term */
      } finally {
        clearTimeout(timer);
      }
    }
  }

  // Filter to Vizag / Visakhapatnam roles if not already facet-filtered
  const vizagPostings = hasUrlFacets
    ? allPostings
    : allPostings.filter((p) => {
        const blob = `${p.locationsText || ''} ${p.externalPath || ''} ${p.title || ''}`;
        return /vizag|visakhapatnam/i.test(blob);
      });

  if (vizagPostings.length === 0) {
    return {
      content: 'No open Visakhapatnam / Vizag job postings found on Workday portal.',
      count: 0,
      structuredJobs: [],
    };
  }

  // Prioritize fresher postings (< 30 days) and deduplicate identical titles
  const sorted = [...vizagPostings].sort((a, b) => {
    const aOld = isOldWorkdayPosting(a.postedOn) ? 1 : 0;
    const bOld = isOldWorkdayPosting(b.postedOn) ? 1 : 0;
    return aOld - bOld;
  });

  const uniqueByTitle: WorkdayListPosting[] = [];
  const seenTitles = new Set<string>();
  for (const p of sorted) {
    const normTitle = String(p.title || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
    if (!normTitle || !p.externalPath) continue;
    if (seenTitles.has(normTitle)) continue;
    seenTitles.add(normTitle);
    uniqueByTitle.push(p);
    if (uniqueByTitle.length >= 8) break;
  }

  const structuredJobs: ExtractedCompanyCareerJob[] = [];
  const companyNameFromTenant = parsed.tenant
    ? parsed.tenant.charAt(0).toUpperCase() + parsed.tenant.slice(1)
    : 'Pfizer';

  const detailBlocks = await Promise.all(
    uniqueByTitle.map(async (p) => {
      const detailApiUrl = `${parsed.origin}/wday/cxs/${parsed.tenant}/${parsed.site}${p.externalPath}`;
      const fallbackPublicUrl = `${parsed.origin}/${parsed.site}${p.externalPath}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12_000);
      try {
        const res = await fetch(detailApiUrl, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const info = data?.jobPostingInfo || {};
        const title = String(info.title || p.title || '').trim();
        const rawLoc = String(info.location || p.locationsText || 'Visakhapatnam').trim();
        const timeType = String(info.timeType || 'Full-Time').trim();
        const postedOn = String(info.postedOn || p.postedOn || '').trim();
        const applyUrl = String(info.externalUrl || fallbackPublicUrl).trim();
        const rawDescHtml = String(info.jobDescription || '');
        const descMd = htmlToCleanMarkdown(rawDescHtml, applyUrl).slice(
          0,
          2_200,
        );

        const responsibilities = extractListUnderHeading(rawDescHtml, /achieve|responsibilit|duties|what you will do/i);
        const eligibility = extractListUnderHeading(rawDescHtml, /what you need|requirement|qualif|eligib/i);
        const normalizedJobType = /part[- ]?time/i.test(timeType)
          ? 'Part-Time'
          : /intern/i.test(timeType)
            ? 'Internship'
            : /contract/i.test(timeType)
              ? 'Contract'
              : 'Full-Time';

        const structuredJob: ExtractedCompanyCareerJob = {
          title,
          company: companyNameFromTenant,
          location: /vizag|visakhapatnam/i.test(rawLoc) ? 'Visakhapatnam' : rawLoc,
          job_type: normalizedJobType,
          work_mode: 'On-site',
          apply_link: applyUrl,
          description: descMd,
          short_description: `Join ${companyNameFromTenant} in Visakhapatnam as ${title}. Open role posted directly on official career portal.`,
          responsibilities: responsibilities.length > 0 ? responsibilities : undefined,
          eligibility: eligibility.length > 0 ? eligibility : undefined,
        };
        structuredJobs.push(structuredJob);

        return [
          `### JOB OPENING: ${title}`,
          `- Location: Visakhapatnam, Andhra Pradesh, India (Site: ${rawLoc})`,
          `- Job Type: ${normalizedJobType}`,
          `- Posted: ${postedOn}`,
          `- Direct Apply Link: [${title}](${applyUrl})`,
          `- Apply URL: ${applyUrl}`,
          `- Job Description:`,
          descMd,
        ].join('\n');
      } catch {
        const fallbackJob: ExtractedCompanyCareerJob = {
          title: String(p.title || 'Role').trim(),
          company: companyNameFromTenant,
          location: 'Visakhapatnam',
          job_type: 'Full-Time',
          work_mode: 'On-site',
          apply_link: fallbackPublicUrl,
          description: `Open position at ${companyNameFromTenant} Vizag site: ${p.title}`,
          short_description: `Join ${companyNameFromTenant} in Visakhapatnam as ${p.title}.`,
        };
        structuredJobs.push(fallbackJob);

        return [
          `### JOB OPENING: ${p.title}`,
          `- Location: Visakhapatnam, Andhra Pradesh, India (Site: ${p.locationsText || 'Visakhapatnam'})`,
          `- Posted: ${p.postedOn || 'Recently'}`,
          `- Apply URL: ${fallbackPublicUrl}`,
        ].join('\n');
      } finally {
        clearTimeout(timer);
      }
    }),
  );

  return {
    content: detailBlocks.join('\n\n---\n\n').slice(0, MAX_CAREER_PAGE_CHARS),
    count: uniqueByTitle.length,
    structuredJobs,
  };
}

/**
 * Convert raw HTML into clean markdown while preserving hyperlinks as `[text](absoluteUrl)`.
 */
export function htmlToCleanMarkdown(html: string, baseUrl: string): string {
  if (!html) return '';
  let clean = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  clean = clean.replace(
    /<a\b[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (_match, href: string, text: string) => {
      const linkText = text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (!linkText) return '';
      const rawHref = (href || '').trim();
      if (!rawHref || rawHref.startsWith('javascript:') || rawHref.startsWith('#')) {
        return ` ${linkText} `;
      }
      try {
        const fullUrl = new URL(rawHref, baseUrl).toString();
        return ` [${linkText}](${fullUrl}) `;
      } catch {
        return ` ${linkText} `;
      }
    },
  );

  clean = clean
    .replace(/<(?:h[1-6]|p|div|tr|li|section|article)\b[^>]*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();

  return clean.slice(0, MAX_CAREER_PAGE_CHARS);
}

export async function scrapeCompanyCareerPage(
  url: string,
  options: {
    companyName?: string;
    firecrawlScrape?: (targetUrl: string) => Promise<string>;
    scrapflyScrape?: (targetUrl: string) => Promise<string>;
  } = {},
): Promise<{
  content: string;
  source: 'workday_cxs' | 'firecrawl' | 'direct_html' | 'scrapfly' | 'direct_portal';
  resolvedUrl: string;
  count?: number;
  structuredJobs?: ExtractedCompanyCareerJob[];
  requiresDirectVisit?: boolean;
  reason?: string;
}> {
  const resolvedUrl = resolveCanonicalCareerPortalUrl(url, options.companyName);
  const verifiedPortal = await scrapeVerifiedVizagPortal(resolvedUrl, options.companyName || '');
  if (verifiedPortal) return verifiedPortal;
  let lastError: Error | null = null;

  // Strategy 0: Native Workday CXS JSON API (for *.myworkdayjobs.com portals like Pfizer)
  if (parseWorkdayPortalUrl(resolvedUrl)) {
    try {
      const wd = await scrapeWorkdayCareerPortal(resolvedUrl);
      if (wd && (wd.content.trim().length >= 40 || (wd.structuredJobs && wd.structuredJobs.length > 0))) {
        return {
          content: wd.content,
          source: 'workday_cxs',
          resolvedUrl,
          count: wd.count,
          structuredJobs: wd.structuredJobs,
        };
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  if (options.firecrawlScrape) {
    try {
      const md = await options.firecrawlScrape(resolvedUrl);
      if (typeof md === 'string' && md.trim().length >= 80) {
        return {
          content: md.trim().slice(0, MAX_CAREER_PAGE_CHARS),
          source: 'firecrawl',
          resolvedUrl,
        };
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25_000);
    try {
      const res = await fetch(resolvedUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache',
          'Sec-Ch-Ua': '"Chromium";v="124", "Google Chrome";v="124"',
          'Sec-Ch-Ua-Mobile': '?0',
          'Sec-Ch-Ua-Platform': '"Windows"',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Sec-Fetch-User': '?1',
          'Upgrade-Insecure-Requests': '1',
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Direct HTTP fetch returned ${res.status}`);
      }
      const html = await res.text();
      if (new URL(resolvedUrl).hostname === 'careers.conduent.com') {
        const structuredJobs = parseConduentSearchJobs(html);
        if (structuredJobs.length) return {
          content: JSON.stringify({ jobs: structuredJobs }), source: 'direct_html', resolvedUrl,
          count: structuredJobs.length, structuredJobs,
        };
      }
      const markdown = htmlToCleanMarkdown(html, resolvedUrl);
      if (markdown.length >= 50) {
        return { content: markdown, source: 'direct_html', resolvedUrl };
      }
      lastError = new Error('Career page HTML contained too little readable text (<50 chars).');
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    lastError = err instanceof Error ? err : new Error(String(err));
  }

  if (options.scrapflyScrape) {
    try {
      const text = await options.scrapflyScrape(resolvedUrl);
      if (typeof text === 'string' && text.trim().length >= 50) {
        return {
          content: text.trim().slice(0, MAX_CAREER_PAGE_CHARS),
          source: 'scrapfly',
          resolvedUrl,
        };
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  // Graceful fallback: Do not throw 502 Bad Gateway to the user when bot protection,
  // single-page app frameworks, or expired SSL prevents automated extraction.
  return {
    content: '',
    source: 'direct_portal',
    resolvedUrl,
    requiresDirectVisit: true,
    reason: lastError?.message || `Could not scrape career page: ${resolvedUrl}`,
  };
}

export function resolveCompanyJobApplyLink(rawApplyLink: unknown, careersUrl: string): string {
  const candidate = typeof rawApplyLink === 'string' ? rawApplyLink.trim() : '';
  if (!candidate || /^(null|undefined|none|n\/a|na|#)$/i.test(candidate)) {
    return careersUrl;
  }
  try {
    const resolved = new URL(candidate, careersUrl);
    if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
      return resolved.toString();
    }
  } catch {
    /* fall back to careersUrl */
  }
  return careersUrl;
}

export function buildCompanyCareersExtractPrompt(
  company: CompanyCareerTarget,
  pageContent: string,
): string {
  const locationHint = (company.location || 'Visakhapatnam').trim();
  const categoryHint = (company.category || 'General').trim();

  return [
    `You are an expert recruiter for Jobs in Vizag (jobsinvizag.in), a verified job portal for Visakhapatnam (Vizag), Andhra Pradesh, India.`,
    `Below is the extracted text/markdown from the official careers page of "${company.name}" (Careers URL: ${company.careers_url}).`,
    `Company primary Vizag location: ${locationHint}. Industry/Category hint: ${categoryHint}.`,
    '',
    `TASK:`,
    `Extract all open job vacancies from this page that are located in Visakhapatnam / Vizag, or remote positions applicable to candidates in Visakhapatnam.`,
    '',
    `CRITICAL LOCATION RULES:`,
    `1. If a job explicitly states another city only (e.g. Hyderabad, Bangalore, Bengaluru, Chennai, Pune, Mumbai, Delhi, Noida, Gurgaon, Kolkata, Ahmedabad, USA, UK, Dubai) and does NOT mention Visakhapatnam or Vizag, DO NOT EXTRACT IT.`,
    `2. Extract jobs where the location includes Visakhapatnam, Vizag, "India - Vizag", or Andhra Pradesh, OR where "${company.name}" is listing roles for its Vizag site/plant/office, OR remote roles open to Visakhapatnam/India.`,
    `3. If the page content explicitly lists "### JOB OPENING: ...", extract each of those job openings!`,
    `4. If no Visag-eligible job openings are listed on the page, return an empty array: {"jobs": []}.`,
    `5. Never invent or hallucinate job openings that are not present in the provided career page content.`,
    `6. For apply_link: if a specific job detail/apply URL is present in the markdown links for that role, use that exact URL; otherwise use "${company.careers_url}".`,
    `7. Provide clean, informative descriptions, responsibilities, eligibility criteria, and skills based on the role details on the page.`,
    '',
    `--- CAREER PAGE CONTENT ---`,
    pageContent.slice(0, MAX_CAREER_PAGE_CHARS),
  ].join('\n');
}
