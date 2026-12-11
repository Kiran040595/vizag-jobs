import { Link, useSearchParams } from 'react-router-dom';
import LegalPageLayout from '../components/LegalPageLayout';
import {
  SITE_COMPANY_LINKEDIN_URL,
  SITE_CONTACT_EMAIL,
  SITE_FOUNDER_LINKEDIN_URL,
  SITE_LEGAL_NAME,
  SITE_LOCATION_DISPLAY,
  SITE_PUBLISHER_NAME,
} from '../lib/siteLegal';

export default function ContactPage() {
  const [searchParams] = useSearchParams();
  const prefilledSubject = (searchParams.get('subject') || '').trim();
  const mailtoHref = prefilledSubject
    ? `mailto:${SITE_CONTACT_EMAIL}?subject=${encodeURIComponent(prefilledSubject)}`
    : `mailto:${SITE_CONTACT_EMAIL}`;

  return (
    <LegalPageLayout
      title="Contact Us"
      seoTitle="Contact | Jobs in Vizag"
      description={`Contact ${SITE_LEGAL_NAME} in ${SITE_LOCATION_DISPLAY} for listing corrections, employer posting help, student account support, or general enquiries.`}
      canonical="/contact"
      showLastUpdated={false}
    >
      <p>
        We welcome questions about employer job posting, student applications and status tracking, listing
        corrections, or general feedback on {SITE_LEGAL_NAME}. If you found an incorrect listing, want a job
        removed, or need account help, please reach out.
      </p>

      {prefilledSubject ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 shadow-sm">
          <p className="font-semibold">Selected request subject: {prefilledSubject}</p>
          <p className="mt-1 text-amber-800">
            Tap our email below to launch your mail app with this subject pre-filled.
          </p>
        </div>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">Publisher details</h2>
        <dl className="mt-4 space-y-3 text-sm sm:text-base">
          <div>
            <dt className="font-semibold text-slate-900">Operator</dt>
            <dd className="mt-1 text-slate-700">{SITE_PUBLISHER_NAME}</dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-900">Website</dt>
            <dd className="mt-1 text-slate-700">{SITE_LEGAL_NAME}</dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-900">Location</dt>
            <dd className="mt-1 text-slate-700">{SITE_LOCATION_DISPLAY}</dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-900">LinkedIn</dt>
            <dd className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              <a
                href={SITE_COMPANY_LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-cyan-700 hover:text-cyan-800"
              >
                Follow JobsInVizag.in on LinkedIn
              </a>
              <a
                href={SITE_FOUNDER_LINKEDIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-cyan-700 hover:text-cyan-800"
              >
                Kiran Kumar Dadi on LinkedIn
              </a>
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">Email</h2>
        <p className="mt-2">
          <a
            href={mailtoHref}
            className="inline-flex min-h-11 items-center break-all text-base font-semibold text-cyan-700 sm:text-lg hover:text-cyan-800"
          >
            {SITE_CONTACT_EMAIL}
          </a>
        </p>
        <p className="mt-3 text-sm text-slate-600">
          We aim to respond within 2–3 business days. For urgent listing takedown requests, include the job
          URL and reason in your subject line.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">What to include</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Wrong or outdated job</strong> — Link to the job page on our site and, if possible, the
            original source URL.
          </li>
          <li>
            <strong>Copyright or trademark concern</strong> — Your contact details and the specific content
            you believe is affected.
          </li>
          <li>
            <strong>Employer posting</strong> — Company name, role title, and how you&apos;d like the listing
            published or updated.
          </li>
          <li>
            <strong>Privacy request</strong> — See our{' '}
            <Link to="/privacy-policy" className="font-semibold text-cyan-700 hover:text-cyan-800">
              Privacy Policy
            </Link>{' '}
            for data-related requests.
          </li>
        </ul>
      </section>

      <p className="text-sm text-slate-600">
        {SITE_LEGAL_NAME} is an independent Visakhapatnam job portal operated by {SITE_PUBLISHER_NAME} from{' '}
        {SITE_LOCATION_DISPLAY}. We are not the hiring employer for listings on this site. See our{' '}
        <Link to="/disclaimer" className="font-semibold text-cyan-700 hover:text-cyan-800">
          Disclaimer
        </Link>{' '}
        for more information.
      </p>
    </LegalPageLayout>
  );
}
