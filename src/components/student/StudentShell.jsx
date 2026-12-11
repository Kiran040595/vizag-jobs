import { NavLink } from 'react-router-dom';
import { useStudentAuth } from '../../hooks/useStudentAuth';
import { SITE_COMPANY_LINKEDIN_URL } from '../../lib/siteLegal';
import LinkedInIcon from '../LinkedInIcon.jsx';
import QuestionNotificationBell from '../QuestionNotificationBell';
import StudentPushOptInCard from './StudentPushOptInCard';

const navItems = [
  { label: 'My profile', to: '/student/profile' },
  { label: 'Applied jobs', to: '/student/applied-jobs' },
  { label: 'Browse jobs', to: '/jobs' },
];

export default function StudentShell({ children, title, description }) {
  const { profile, signOut, user } = useStudentAuth();

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.12),_transparent_30%),linear-gradient(180deg,_#f8fbff_0%,_#f8fafc_55%,_#ffffff_100%)]">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-indigo-600">Student portal</p>
            <h1 className="mt-2 break-words text-2xl font-black sm:text-3xl text-slate-950">{title}</h1>
            {description ? <p className="mt-2 text-sm text-slate-600">{description}</p> : null}
            {profile?.full_name ? (
              <p className="mt-1 text-sm font-medium text-slate-500">{profile.full_name}</p>
            ) : null}
          </div>
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
            <QuestionNotificationBell />
            <div className="min-w-0 max-w-full break-all rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
              {user?.email}
            </div>
            <button
              type="button"
              onClick={() => signOut()}
              className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              Sign out
            </button>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-7xl flex-wrap gap-2 px-4 pb-5 sm:px-6 lg:px-8">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `inline-flex min-h-11 items-center justify-center rounded-2xl px-4 py-2 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <a
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          >
            View site
          </a>
          <a
            href={SITE_COMPANY_LINKEDIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-[#0A66C2] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#004182]"
          >
            <LinkedInIcon />
            Follow us on LinkedIn
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl min-w-0 px-3 py-6 pb-mobile-chrome sm:px-6 sm:py-8 lg:px-8">
        <StudentPushOptInCard userId={user?.id} />
        {children}
      </main>
    </div>
  );
}
