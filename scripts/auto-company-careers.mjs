#!/usr/bin/env node
/**
 * Automated pipeline for direct company career pages in Visakhapatnam.
 *
 * Scrapes curated company career sites, parses job openings with Gemini 2.0 Flash,
 * filters for Visakhapatnam/Vizag roles, and publishes them to Supabase.
 *
 * Usage:
 *   node scripts/auto-company-careers.mjs
 *   node scripts/auto-company-careers.mjs --dry-run
 *   node scripts/auto-company-careers.mjs --company "Fluentgrid"
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { applyLocalEnv, pipelineConfig } from './lib/pipeline-env.mjs';
import {
  fetchExistingJobKeys,
  publishJob,
  upgradeThirdPartyJobToDirect,
} from './lib/pipeline-publish.mjs';
import {
  getEligibleVerifiedCompanies,
  markCompanyLastFetched,
  getSupabaseClient,
} from './lib/linked-db.mjs';
import {
  extractCanonicalJobPostingId,
  findUpgradeableThirdPartyMatches,
  getCompanyTitleDedupeKeys,
  normalizeUrlForCompare,
  shouldSkipCompanyCareerJob,
} from '../src/lib/companyCareerFetchAutomation.js';import {
  parseWorkdayPortalUrl,
  scrapeWorkdayCareerPortal,
  resolveCanonicalCareerPortalUrl,
  parseConduentSearchJobs,
  scrapeVerifiedVizagPortal,
} from '../supabase/functions/fetch-external-jobs/company-careers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

applyLocalEnv();

const log = (msg) => console.log(`[auto-company-careers] ${msg}`);

function getGeminiApiKeys() {
  const pool = [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEYS,
    process.env.VITE_GEMINI_API_KEY,
  ]
    .filter(Boolean)
    .flatMap((entry) => entry.split(/[,;\n]/))
    .map((k) => k.trim())
    .filter((k) => k.length > 5);

  return [...new Set(pool)];
}

function getFirecrawlApiKey() {
  const pool = [
    process.env.FIRECRAWL_API_KEY,
    process.env.FIRECRAWL_API_KEYS,
    process.env.FIRECRAWL_API_KEY_VIZAG_IT,
  ]
    .filter(Boolean)
    .flatMap((entry) => entry.split(/[,;\n]/))
    .map((k) => k.trim())
    .filter((k) => k.length > 5);

  return pool[0] || null;
}

const EXTRACT_JOBS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    jobs: {
      type: 'ARRAY',
      description: 'List of jobs located in or open to Visakhapatnam / Vizag.',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          company: { type: 'STRING' },
          location: { type: 'STRING', description: 'Visakhapatnam or remote with Vizag mention' },
          category: { type: 'STRING' },
          job_type: { type: 'STRING', enum: ['Full-Time', 'Part-Time', 'Internship', 'Contract'] },
          work_mode: { type: 'STRING', enum: ['On-site', 'Remote', 'Hybrid'] },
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

/** Simple HTML-to-text converter preserving links */
function htmlToCleanMarkdown(html, baseUrl) {
  if (!html) return '';
  let clean = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  // Convert hyperlinks
  clean = clean.replace(/<a\b[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, text) => {
    const linkText = text.replace(/<[^>]+>/g, '').trim();
    if (!linkText) return '';
    try {
      const fullUrl = new URL(href, baseUrl).toString();
      return ` [${linkText}](${fullUrl}) `;
    } catch {
      return ` ${linkText} `;
    }
  });

  // Convert headings & line breaks
  clean = clean
    .replace(/<(?:h[1-6]|p|div|tr|li)\b[^>]*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();

  return clean.slice(0, 50_000); // safety length cap
}

async function scrapeCareerPage(url, firecrawlKey, companyName) {
  const resolvedUrl = resolveCanonicalCareerPortalUrl(url, companyName);
  const verifiedPortal = await scrapeVerifiedVizagPortal(resolvedUrl, companyName);
  if (verifiedPortal) return verifiedPortal;

  // Strategy 0: Workday CXS JSON API (Pfizer, etc.)
  if (parseWorkdayPortalUrl(resolvedUrl)) {
    try {
      log(`Scraping via native Workday CXS API: ${resolvedUrl}`);
      const wd = await scrapeWorkdayCareerPortal(resolvedUrl);
      if (wd && (wd.content.trim().length >= 40 || (wd.structuredJobs && wd.structuredJobs.length > 0))) {
        return {
          content: wd.content,
          source: 'workday_cxs',
          resolvedUrl,
          structuredJobs: wd.structuredJobs,
        };
      }
    } catch (err) {
      log(`Workday CXS API scrape failed: ${err.message}. Falling back...`);
    }
  }

  // Strategy 1: Firecrawl (if key available)
  if (firecrawlKey) {
    try {
      log(`Scraping via Firecrawl: ${resolvedUrl}`);
      const res = await fetch('https://api.firecrawl.dev/v1/scrape', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${firecrawlKey}`,
        },
        body: JSON.stringify({
          url: resolvedUrl,
          formats: ['markdown'],
          onlyMainContent: true,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const md = data?.data?.markdown || '';
        if (md.trim().length > 100) {
          return { content: md.slice(0, 50_000), source: 'firecrawl', resolvedUrl };
        }
      }
    } catch (err) {
      log(`Firecrawl failed for ${resolvedUrl}: ${err.message}. Trying direct fetch fallback...`);
    }
  }

  // Strategy 2: Direct HTTP fetch fallback
  log(`Scraping via direct fetch: ${resolvedUrl}`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const res = await fetch(resolvedUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const html = await res.text();
    if (new URL(resolvedUrl).hostname === 'careers.conduent.com') {
      const structuredJobs = parseConduentSearchJobs(html);
      if (structuredJobs.length) return { content: JSON.stringify({ jobs: structuredJobs }), source: 'direct_html', resolvedUrl, structuredJobs };
    }
    const markdown = htmlToCleanMarkdown(html, resolvedUrl);
    return { content: markdown, source: 'direct_html', resolvedUrl };
  } finally {
    clearTimeout(timer);
  }
}

async function parseJobsWithGemini(company, pageContent, lookbackDays = 6) {
  const keys = getGeminiApiKeys();
  if (keys.length === 0) {
    throw new Error('No GEMINI_API_KEY configured.');
  }

  const prompt = [
    `You are an expert recruiter for Jobs in Vizag (jobsinvizag.in), a job portal for Visakhapatnam, Andhra Pradesh, India.`,
    `Below is the extracted text from the official career page of "${company.name}" (Careers URL: ${company.careers_url}).`,
    company.location_hint ? `Company location in Vizag: ${company.location_hint}.` : '',
    '',
    `TASK:`,
    `Extract all open job vacancies that are located in Visakhapatnam / Vizag, or remote positions applicable to candidates in Vizag.`,
    `CRITICAL LOCATION RULE:`,
    `- If a job is explicitly located in other cities (e.g. Hyderabad, Bangalore, Bengaluru, Chennai, Pune, Mumbai, Delhi, Noida, Gurgaon, USA), DO NOT EXTRACT IT.`,
    `- Only extract jobs where the location is Visakhapatnam / Vizag or local localities (e.g. Rushikonda, Duvvada, Gajuwaka, Gambheeram, Parawada, Sheela Nagar, Madhurawada, Pendurthi, Anakapalle) or where it is clearly a local opening for this office/remote.`,
    `- DATE WINDOW: Only extract jobs posted within the last ${lookbackDays} days (or active vacancies currently open if posted date is unspecified). Do not include positions explicitly closed or posted more than ${lookbackDays} days ago.`,
    `- If no specific Vizag jobs are listed, return an empty array {"jobs": []}.`,
    `- Ensure apply_link is a valid URL (if a specific job link exists in markdown, use it; otherwise use ${company.careers_url}).`,
    `- Keep descriptions informative, professional, and clean.`,
    '',
    `CAREER PAGE CONTENT:`,
    pageContent,
  ]
    .filter(Boolean)
    .join('\n');

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  let lastErr = null;

  for (const apiKey of keys) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60_000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json',
            responseSchema: EXTRACT_JOBS_SCHEMA,
          },
        }),
        signal: controller.signal,
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        lastErr = new Error(payload?.error?.message || `Gemini error HTTP ${res.status}`);
        continue;
      }

      const rawText =
        payload?.candidates?.[0]?.content?.parts?.[0]?.text ||
        payload?.candidates?.[0]?.text ||
        '{}';

      const parsed = JSON.parse(rawText);
      return Array.isArray(parsed?.jobs) ? parsed.jobs : [];
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr || new Error('All Gemini API keys failed.');
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');
  const isForce = process.argv.includes('--force');
  const targetCompanyArg = process.argv.find((_, i, arr) => arr[i - 1] === '--company');
  const daysArgIndex = process.argv.indexOf('--days');
  const lookbackDays =
    daysArgIndex !== -1 && process.argv[daysArgIndex + 1]
      ? Math.max(1, parseInt(process.argv[daysArgIndex + 1], 10))
      : 6;
  const cooldownArgIndex = process.argv.indexOf('--cooldown-days');
  const cooldownDays =
    cooldownArgIndex !== -1 && process.argv[cooldownArgIndex + 1]
      ? parseInt(process.argv[cooldownArgIndex + 1], 10)
      : 7;
  const limitArgIndex = process.argv.indexOf('--limit');
  const limit =
    limitArgIndex !== -1 && process.argv[limitArgIndex + 1]
      ? parseInt(process.argv[limitArgIndex + 1], 10)
      : null;

  log(`Starting Direct Company Careers Pipeline (DryRun: ${isDryRun}, LookbackDays: ${lookbackDays}, CooldownDays: ${cooldownDays}, Force: ${isForce})...`);

  // 1. Load active companies respecting the 7-day cooldown
  let companies = [];
  try {
    if (targetCompanyArg) {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('companies')
        .select('id, name, website, careers_url, verified_careers_url, category, location, last_fetched_at, is_active_for_scrape, is_directory_approved')
        .ilike('name', `%${targetCompanyArg.trim()}%`);
      if (error) throw error;
      companies = data || [];
      log(`Targeted fetch for "${targetCompanyArg}": found ${companies.length} matching company(ies).`);
    } else if (isForce) {
      companies = await getEligibleVerifiedCompanies(limit, 0);
      log(`Forced fetch (bypassing cooldown): found ${companies.length} verified company(ies).`);
    } else {
      companies = await getEligibleVerifiedCompanies(limit, cooldownDays);
    }
  } catch (err) {
    throw new Error(`Cannot load approved company targets: ${err.message}`);
  }

  if (!companies || companies.length === 0) {
    if (targetCompanyArg) {
      log(`No matching company found for "${targetCompanyArg}".`);
    } else {
      log(`[COOLDOWN] All verified companies have been fetched within the last ${cooldownDays} days.`);
      log(`[COOLDOWN] 7-day cooldown is active for all companies. Skipping fetch until next schedule.`);
    }
    return;
  }

  log(`Loaded ${companies.length} active company target(s) due for fetch:`);
  for (const c of companies) {
    log(`  • ${c.name} (Last fetched: ${c.last_fetched_at ? c.last_fetched_at.slice(0, 16) : 'Never'})`);
  }

  // 2. Fetch existing job keys across all rows (applyLinks/jobPostingIds/slugs are all-time; companyTitleKeys are 30d active)
  let existing = { slugs: new Set(), applyLinks: new Set(), companyTitleKeys: new Set(), companyTitleMatches: new Map(), jobPostingIds: new Set() };
  if (!isDryRun) {
    try {
      existing = await fetchExistingJobKeys(0);
      log(`Loaded ${existing.slugs.size} existing slugs for deduplication.`);
    } catch (err) {
      log(`Warning: Could not fetch existing keys: ${err.message}. Proceeding carefully.`);
    }
  }
  const firecrawlKey = getFirecrawlApiKey();
  if (firecrawlKey) {
    log('Firecrawl API key detected; dynamic rendering enabled.');
  } else {
    log('No Firecrawl key found; using resilient direct HTML parser.');
  }

  const report = {
    startedAt: new Date().toISOString(),
    finishedAt: null,
    dryRun: isDryRun,
    companiesProcessed: 0,
    totalJobsFound: 0,
    publishedJobs: 0,
    skippedJobs: 0,
    details: [],
  };

  for (const company of companies) {
    const careersUrl = company.verified_careers_url || company.careers_url;
    if (!careersUrl) {
      log(`Skipping ${company.name}: no career URL configured.`);
      continue;
    }

    log(`\n========================================`);
    log(`Checking: ${company.name} (${careersUrl}) - Last fetched: ${company.last_fetched_at || 'Never'}`);

    const companyReport = {
      company: company.name,
      careersUrl,
      jobsFound: 0,
      published: 0,
      skipped: 0,
      error: null,
      jobs: [],
    };

    try {
      const { content, source, resolvedUrl, structuredJobs } = await scrapeCareerPage(
        careersUrl,
        firecrawlKey,
        company.name,
      );
      const effectiveCareersUrl = resolvedUrl || careersUrl;
      log(`Fetched ${content.length} characters of page text via ${source}.`);

      let extractedJobs = [];
      if (Array.isArray(structuredJobs) && structuredJobs.length > 0) {
        log(`Using ${structuredJobs.length} structured job(s) directly from verified portal.`);
        extractedJobs = structuredJobs;
      } else {
        const geminiKeys = getGeminiApiKeys();
        if (geminiKeys.length > 0 && content.length >= 50) {
          log(`Analyzing with Gemini for Vizag roles (last ${lookbackDays} days)...`);
          try {
            extractedJobs = await parseJobsWithGemini(company, content, lookbackDays);
          } catch (gemErr) {
            log(`Gemini analysis warning: ${gemErr.message}`);
          }
        }
      }

      const isVerifiedEmptyPortal = Array.isArray(structuredJobs) && structuredJobs.length === 0;
      if (extractedJobs.length === 0 && !isVerifiedEmptyPortal && content.length < 50) {
        log(`Page content too short, skipping.`);
        companyReport.error = 'Page content too short';
        report.details.push(companyReport);
        continue;
      }
      if (isVerifiedEmptyPortal && extractedJobs.length === 0) {
        log(`Verified portal returned 0 active Vizag job(s); marking cooldown.`);
      }
      log(`Found ${extractedJobs.length} potential Vizag job(s).`);

      companyReport.jobsFound = extractedJobs.length;
      report.totalJobsFound += extractedJobs.length;

      for (const rawJob of extractedJobs) {
        const job = {
          ...rawJob,
          company: company.name,
          location: rawJob.location || '',
          category: rawJob.category || company.category || 'General',
          source_name: 'Direct Company Website',
          source_url: effectiveCareersUrl,
          apply_link: rawJob.apply_link || effectiveCareersUrl,
        };

        const titleKeys = getCompanyTitleDedupeKeys(job.company, job.title);
        const { skip, reason } = shouldSkipCompanyCareerJob(job, effectiveCareersUrl, existing);
        if (skip) {
          if (/role already published/i.test(reason)) {
            const upgradeMatches = findUpgradeableThirdPartyMatches(job, effectiveCareersUrl, existing);
            if (upgradeMatches) {
              if (isDryRun) {
                log(`  [DRY-RUN WOULD UPGRADE TO DIRECT] "${job.title}" -> /jobs/${upgradeMatches.primary.slug}`);
                companyReport.published += 1;
                report.publishedJobs += 1;
                companyReport.jobs.push({ title: job.title, slug: upgradeMatches.primary.slug, status: 'dry_run_upgraded' });
                for (const k of titleKeys) existing.companyTitleMatches?.delete(k);
                continue;
              }
              try {
                const { updated, archivedCount } = await upgradeThirdPartyJobToDirect(
                  upgradeMatches,
                  job,
                  effectiveCareersUrl,
                );
                log(`  [UPGRADED TO DIRECT] "${updated.title}" -> /jobs/${updated.slug} (archived ${archivedCount} third-party duplicate(s))`);
                companyReport.published += 1;
                report.publishedJobs += 1;
                companyReport.jobs.push({ title: updated.title, slug: updated.slug, status: 'upgraded_to_direct' });
                if (updated.apply_link) {
                  existing.applyLinks.add(normalizeUrlForCompare(updated.apply_link));
                  const postingId = extractCanonicalJobPostingId(updated.apply_link);
                  if (postingId) existing.jobPostingIds?.add(postingId);
                }
                for (const k of titleKeys) existing.companyTitleMatches?.delete(k);
                continue;
              } catch (upErr) {
                log(`  [SKIP] "${job.title}" -> Upgrade warning: ${upErr.message}`);
              }
            }
          }

          log(`  [SKIP] "${job.title}" -> ${reason}`);
          companyReport.skipped += 1;
          report.skippedJobs += 1;
          companyReport.jobs.push({ title: job.title, status: 'skipped', reason });
          continue;
        }

        if (isDryRun) {
          log(`  [DRY-RUN WOULD PUBLISH] "${job.title}" (${job.location})`);
          companyReport.published += 1;
          report.publishedJobs += 1;
          companyReport.jobs.push({ title: job.title, status: 'dry_run_published' });
          for (const k of titleKeys) existing.companyTitleKeys.add(k);
        } else {
          try {
            const inserted = await publishJob(job, 'published');
            log(`  [PUBLISHED] "${inserted.title}" -> /jobs/${inserted.slug}`);
            companyReport.published += 1;
            report.publishedJobs += 1;
            companyReport.jobs.push({ title: inserted.title, slug: inserted.slug, status: 'published' });

            // Add to in-memory set to prevent duplicate within the same run
            if (inserted.slug) existing.slugs.add(inserted.slug.toLowerCase());
            if (inserted.apply_link) {
              existing.applyLinks.add(normalizeUrlForCompare(inserted.apply_link));
              const postingId = extractCanonicalJobPostingId(inserted.apply_link);
              if (postingId) existing.jobPostingIds?.add(postingId);
            }
            for (const k of titleKeys) existing.companyTitleKeys.add(k);
          } catch (pubErr) {
            log(`  [ERROR PUBLISHING] "${job.title}": ${pubErr.message}`);
            companyReport.skipped += 1;
            report.skippedJobs += 1;
            companyReport.jobs.push({ title: job.title, status: 'error', reason: pubErr.message });
          }
        }      }
    } catch (compErr) {
      log(`Error processing ${company.name}: ${compErr.message}`);
      companyReport.error = compErr.message;
    }

    // Update company last_fetched_at in Supabase to enforce 7-day cooldown across runners
    if (!isDryRun && company.id) {
      try {
        await markCompanyLastFetched(company.id, company.name);
        const nextFetchDate = new Date(Date.now() + cooldownDays * 24 * 60 * 60 * 1000).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
        log(`[COOLDOWN] Marked ${company.name} last_fetched_at. Cooldown locked until ${nextFetchDate}.`);
      } catch (markErr) {
        log(`Warning: Could not update cooldown for ${company.name}: ${markErr.message}`);
      }
    }

    report.details.push(companyReport);
    report.companiesProcessed += 1;
  }

  report.finishedAt = new Date().toISOString();

  log(`\n========================================`);
  log(`SUMMARY:`);
  log(`Companies Processed: ${report.companiesProcessed}`);
  log(`Jobs Found: ${report.totalJobsFound}`);
  log(`Jobs Published: ${report.publishedJobs}`);
  log(`Jobs Skipped: ${report.skippedJobs}`);

  // Write report
  const reportFileName = `company-careers-automation-report-${Date.now()}.json`;
  const reportPath = path.join(projectRoot, reportFileName);
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
  log(`Report saved to ${reportFileName}`);
}

main().catch((err) => {
  console.error(`[auto-company-careers] Fatal error:`, err);
  process.exit(1);
});
