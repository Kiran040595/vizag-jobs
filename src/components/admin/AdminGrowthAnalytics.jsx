import { useEffect, useState } from 'react';
import { fetchNotificationAnalyticsData } from '../../services/adminNotificationAnalytics';

const ranges = [
  ['24h', 'Last 24 hours'],
  ['7d', 'Last 7 days'],
  ['30d', 'Last 30 days'],
  ['90d', 'Last 90 days'],
  ['1y', 'Last 1 year'],
];

export default function AdminGrowthAnalytics({ collapseOnMobile = false }) {
  const [range, setRange] = useState('24h');
  const [data, setData] = useState(null);
  const [mobileExpanded, setMobileExpanded] = useState(!collapseOnMobile);

  useEffect(() => {
    const cacheKey = `vizag_admin_growth_analytics_${range}`;
    try {
      const cached = JSON.parse(window.sessionStorage.getItem(cacheKey) || 'null');
      if (cached?.savedAt && Date.now() - cached.savedAt < 5 * 60 * 1000) {
        setData(cached.data);
        return undefined;
      }
    } catch {
      // Fetch fresh data when session storage is unavailable or malformed.
    }

    let active = true;
    fetchNotificationAnalyticsData()
      .then((nextData) => {
        if (!active) return;
        setData(nextData);
        try {
          window.sessionStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), data: nextData }));
        } catch {
          // Ignore storage quota/private-mode errors.
        }
      })
      .catch(() => {
        if (active) setData(null);
      });
    return () => {
      active = false;
    };
  }, [range]);

  const selected = data?.stats?.timeRangeAnalytics?.find((item) => item.id === range);
  const cards = [
    ['Push subscribers', selected?.pushSubscribers, 'text-cyan-700'],
    ['Student registrations', selected?.studentRegistrations, 'text-indigo-700'],
    ['Employer registrations', selected?.employerRegistrations, 'text-emerald-700'],
    ['Employer submissions', selected?.employerSubmissions, 'text-amber-700'],
  ];

  return (
    <section className="mb-4 rounded-3xl border border-cyan-100 bg-gradient-to-br from-cyan-50 via-white to-indigo-50 p-3.5 shadow-sm sm:mb-6 sm:rounded-[2rem] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:items-start sm:gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 sm:text-xs">Admin overview</p>
          <h2 className="mt-0.5 text-base font-black text-slate-950 sm:mt-1 sm:text-xl">Growth analytics</h2>
          <p className={`mt-1 text-sm text-slate-600 ${collapseOnMobile && !mobileExpanded ? 'hidden sm:block' : ''}`}>
            New activity during the selected period. Push counts are browser/device subscriptions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {collapseOnMobile ? (
            <button
              type="button"
              onClick={() => setMobileExpanded((v) => !v)}
              className="min-h-11 rounded-xl border border-cyan-200 bg-white px-3 py-2 text-xs font-bold text-cyan-800 sm:hidden"
            >
              {mobileExpanded ? 'Hide Stats' : 'Show Stats'}
            </button>
          ) : null}
          <select
            aria-label="Analytics period"
            value={range}
            onChange={(event) => setRange(event.target.value)}
            className={`min-h-11 rounded-xl border border-cyan-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 ${
              collapseOnMobile && !mobileExpanded ? 'hidden sm:block' : ''
            }`}
          >
            {ranges.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className={`mt-4 gap-3 sm:mt-5 sm:grid sm:grid-cols-2 lg:grid-cols-4 ${mobileExpanded ? 'grid grid-cols-2' : 'hidden sm:grid'}`}>
        {cards.map(([label, value, color]) => (
          <div key={label} className="rounded-2xl border border-white/80 bg-white/80 p-3 sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">{label}</p>
            <p className={`mt-1 text-2xl font-black sm:mt-2 sm:text-3xl ${color}`}>{value == null ? '…' : value.toLocaleString()}</p>
            <p className="mt-0.5 text-[11px] text-slate-500 sm:mt-1 sm:text-xs">{selected?.label || 'Loading…'}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
