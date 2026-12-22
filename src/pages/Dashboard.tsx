import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { CountUp } from '../components/ui';
import {
  Listing, MatchProfile, TrackedItem, AlertRule, SavedSearch, Filters,
  computeDashboard, alertMatches, DEPARTMENT_LABELS, EDUCATION_LABELS,
} from '../lib/engine';

// Professional dashboard: navy/slate, one accent, plain SVG charts, no gradients.
const COLORS = ['#1668b4', '#0e7c86', '#1d4e89', '#5b7fa6', '#8a3b3b', '#3f7d4e', '#7a6a2f', '#5b4a8a'];

function Bars({ rows, max }: { rows: { label: string; count: number; sub?: string }[]; max?: number }) {
  const m = max ?? Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="dashbars">
      {rows.map((r, i) => (
        <div className="dashbar" key={r.label}>
          <span className="dashbar-label" title={r.label}>{r.label}</span>
          <span className="dashbar-track">
            <motion.i initial={{ width: 0 }} animate={{ width: `${Math.max(1.5, (r.count / m) * 100)}%` }}
              transition={{ duration: 0.7, delay: Math.min(i, 14) * 0.04, ease: 'easeOut' }}
              style={{ background: COLORS[i % COLORS.length] }} />
          </span>
          <span className="dashbar-n">{r.count.toLocaleString('en-IN')}{r.sub ? <small> · {r.sub}</small> : null}</span>
        </div>
      ))}
      {rows.length === 0 && <p className="sub">No data in current filter.</p>}
    </div>
  );
}

function Donut({ slices, centerCap = 'listings' }: { slices: { label: string; count: number }[]; centerCap?: string }) {
  const total = slices.reduce((a, s) => a + s.count, 0) || 1;
  let acc = 0;
  const R = 52, C = 2 * Math.PI * R;
  return (
    <div className="dashdonut">
      <svg viewBox="0 0 140 140" role="img" aria-label={slices.map((s) => `${s.label} ${s.count}`).join(', ')}>
        {slices.map((s, i) => {
          const frac = s.count / total;
          const el = (
            <circle key={s.label} cx="70" cy="70" r={R} fill="none" strokeWidth="20"
              stroke={COLORS[i % COLORS.length]}
              strokeDasharray={`${Math.max(0, frac * C - 2)} ${C}`}
              strokeDashoffset={-acc * C} transform="rotate(-90 70 70)" />
          );
          acc += frac;
          return el;
        })}
        <text x="70" y="66" textAnchor="middle" className="dashdonut-total">{total.toLocaleString('en-IN')}</text>
        <text x="70" y="84" textAnchor="middle" className="dashdonut-cap">{centerCap}</text>
      </svg>
      <ul className="dashlegend">
        {slices.map((s, i) => (
          <li key={s.label}><i style={{ background: COLORS[i % COLORS.length] }} />
            {s.label} <b>{s.count.toLocaleString('en-IN')}</b>
            <span className="sub"> ({Math.round((s.count / total) * 100)}%)</span></li>
        ))}
      </ul>
    </div>
  );
}

function Trend({ points }: { points: { date: string; count: number }[] }) {
  const [days, setDays] = useState(30);
  const pts = points.slice(-days);
  const max = Math.max(1, ...pts.map((p) => p.count));
  const W = 640, H = 150, pad = 8;
  const x = (i: number) => pad + (i / Math.max(1, pts.length - 1)) * (W - pad * 2);
  const y = (v: number) => H - 22 - (v / max) * (H - 44);
  const line = pts.map((p, i) => `${x(i)},${y(p.count)}`).join(' ');
  return (
    <div>
      <div className="dashrange" role="group" aria-label="Trend range">
        {[14, 30].map((d) => (
          <button key={d} className={`ghostbtn ${days === d ? 'on' : ''}`} onClick={() => setDays(d)}>
            Last {d} days
          </button>
        ))}
        <span className="sub">peak {max} postings/day · from published posted dates</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="dashtrend" role="img"
        aria-label={`Postings trend, peak ${max} per day`}>
        <polyline points={`${pad},${H - 22} ${line} ${W - pad},${H - 22}`}
          fill="rgba(22,104,180,.10)" stroke="none" />
        <polyline points={line} fill="none" stroke="#1668b4" strokeWidth="2.5" strokeLinejoin="round" />
        {pts.map((p, i) => p.count === max && (
          <g key={p.date}><circle cx={x(i)} cy={y(p.count)} r="4" fill="#1668b4" />
            <text x={x(i)} y={y(p.count) - 8} textAnchor="middle" className="dashtrend-cap">{p.count}</text></g>
        ))}
        <text x={pad} y={H - 4} className="dashtrend-cap">{pts[0]?.date.slice(5)}</text>
        <text x={W - pad} y={H - 4} textAnchor="end" className="dashtrend-cap">{pts[pts.length - 1]?.date.slice(5)}</text>
      </svg>
    </div>
  );
}

export default function Dashboard(props: {
  listings: Listing[]; skills: string[]; profile: MatchProfile;
  tracked: TrackedItem[]; checklists: Record<string, boolean[]>;
  alerts: AlertRule[]; savedSearches: SavedSearch[]; filters: Filters;
  lastChecked: string | null; checking: boolean; onRefresh: () => void;
  onOpen: (l: Listing) => void; onGoFind: () => void;
}) {
  const { listings, skills, profile, tracked, checklists, alerts, savedSearches, filters } = props;
  // Dashboard syncs with main India / department / education filters.
  const scoped = useMemo(() => listings.filter((l) => {
    if (filters.location === 'india' && !l.india) return false;
    if (filters.location === 'remote' && !l.remote) return false;
    if (filters.department !== 'all' && (l.department ?? 'other') !== filters.department) return false;
    return true;
  }), [listings, filters.location, filters.department]);
  const d = useMemo(
    () => computeDashboard(scoped, skills, profile, tracked, checklists),
    [scoped, skills, profile, tracked, checklists]);
  const k = d.kpis;
  const scopeLabel = [
    filters.location === 'india' ? 'India only' : filters.location === 'remote' ? 'Remote' : 'All places',
    filters.department !== 'all' ? DEPARTMENT_LABELS[filters.department] : 'All departments',
    profile.level && profile.level !== 'any' ? EDUCATION_LABELS[profile.level] : 'Any level',
  ].join(' · ');
  const funnelMax = Math.max(1, ...d.funnel.map((f) => f.count));

  return (
    <div className="dashboard">
      <div className="dashhead">
        <div>
          <p className="sub">Scope: {scopeLabel} — change filters on the Find page, dashboard follows. Every number computed live from current listings.</p>
        </div>
        <button className="ghostbtn" onClick={props.onRefresh} disabled={props.checking}>
          {props.checking ? 'Checking…' : 'Refresh data'}
        </button>
      </div>

      <section className="dashkpis" aria-label="Key numbers">
        {([
          [k.total, 'total listings'], [k.india, 'India / India-eligible'],
          [k.interns, 'internships'], [k.entry, 'entry-level'],
          [k.newToday, 'new today (24h)'], [k.closingSoon, 'closing in 7 days'],
          [k.avgStipendInr ? `₹${k.avgStipendInr.toLocaleString('en-IN')}` : '—',
            `avg stipend/mo (${k.stipendKnown} known)`],
          [k.sourcesLive, 'sources live'],
        ] as [string | number, string][]).map(([v, label]) => (
          <motion.div className="dashkpi" key={label} initial={{opacity:0,y:10}} animate={{opacity:1,y:0}}><b>{typeof v === 'number' ? <CountUp value={v} /> : v}</b><span>{label}</span></motion.div>
        ))}
      </section>

      <div className="dashgrid">
        <section className="dashcard wide">
          <h3>Listings by department <span className="sub">(inferred, like LinkedIn functions)</span></h3>
          <Bars rows={d.byDepartment} />
        </section>
        <section className="dashcard">
          <h3>Education level split <span className="sub">(eligible, inferred — levels overlap)</span></h3>
          <Donut slices={d.educationSplit} centerCap="eligible counts" />
        </section>
        <section className="dashcard">
          <h3>Work mode</h3>
          <Donut slices={d.workModeSplit} />
          <p className="sub">WFH share: {k.wfhShare}% · fresher-friendly: {k.fresherFriendly.toLocaleString('en-IN')} · student-tagged: {k.studentTagged.toLocaleString('en-IN')}</p>
        </section>
        <section className="dashcard">
          <h3>Listings by city</h3>
          <Bars rows={d.byCity} />
        </section>
        <section className="dashcard">
          <h3>Stipend distribution <span className="sub">(₹/month approx, {k.stipendKnown} with known stipend)</span></h3>
          <Bars rows={d.stipendHistogram.map((b) => ({ label: b.bucket, count: b.count }))} />
        </section>
        <section className="dashcard wide">
          <h3>Posted over time</h3>
          <Trend points={d.postedTrend} />
        </section>
        <section className="dashcard">
          <h3>Most hiring companies</h3>
          <Bars rows={d.topCompanies.map((c) => ({
            label: c.company, count: c.count,
            sub: `${c.internCount} intern${c.direct ? ' · direct' : ''}`,
          }))} />
        </section>
        <section className="dashcard">
          <h3>Hottest departments <span className="sub">(new this week)</span></h3>
          <Bars rows={d.hottestDepartments.map((h) => ({
            label: `${h.icon} ${h.label}`, count: h.newThisWeek, sub: `${h.total} total`,
          }))} />
        </section>
        <section className="dashcard">
          <h3>Source contribution <span className="sub">(top 12)</span></h3>
          <Bars rows={d.sourceContribution} />
        </section>

        <section className="dashcard wide personal">
          <h3>My dashboard — {profile.departments?.length
            ? profile.departments.map((x) => DEPARTMENT_LABELS[x]).join(', ')
            : 'pick My department for personalised matches'}
            {profile.level && profile.level !== 'any' ? ` · ${EDUCATION_LABELS[profile.level]}` : ''}</h3>
          <div className="dashpersonal">
            <div>
              <h4>My match distribution</h4>
              <Bars rows={d.matchDistribution.map((b) => ({ label: b.bucket, count: b.count }))} />
              <h4 style={{ marginTop: 16 }}>Application funnel</h4>
              {tracked.length === 0
                ? <p className="sub">Nothing tracked yet — Save a listing on the Find page.</p>
                : d.funnel.map((f) => (
                  <div className="dashbar" key={f.stage}>
                    <span className="dashbar-label">{f.stage}</span>
                    <span className="dashbar-track"><i style={{ width: `${(f.count / funnelMax) * 100}%`, background: '#1668b4' }} /></span>
                    <span className="dashbar-n">{f.count}</span>
                  </div>
                ))}
              <p className="sub">Checklist progress across tracked applications: <b>{d.checklistAvg}%</b> average</p>
              <h4 style={{ marginTop: 16 }}>Skill-gap top 5</h4>
              {d.skillGaps.length === 0 ? <p className="sub">No gaps in your top matches.</p>
                : <Bars rows={d.skillGaps.map((g) => ({ label: g.skill, count: g.count, sub: `${g.share}% of top matches` }))} />}
              <h4 style={{ marginTop: 16 }}>Alerts &amp; saved searches</h4>
              <p className="sub">
                {alerts.length} alert rule{alerts.length === 1 ? '' : 's'}
                {alerts.length ? ` · ${alerts.reduce((a, r) => a + alertMatches(r, listings, skills, profile).length, 0)} current hits` : ''}
                {' · '}{savedSearches.length} saved search{savedSearches.length === 1 ? '' : 'es'}
              </p>
            </div>
            <div>
              <h4>My top 10 matches</h4>
              <ol className="dashtop">
                {d.topMatches.map((l) => (
                  <li key={l.id}>
                    <button onClick={() => props.onOpen(l)}>
                      <span className="dashtop-score">{l.match.score}%</span>
                      <span><b>{l.title}</b><small>{l.company} · {l.location}
                        {l.stipend ? ` · ${l.stipend}` : ''}</small></span>
                    </button>
                  </li>
                ))}
              </ol>
              <button className="ghostbtn" onClick={props.onGoFind}>See all in Find →</button>
            </div>
          </div>
        </section>

        <section className="dashcard wide">
          <h3>Refresh status</h3>
          <div className="dashrefresh">
            <span>Last checked: <b>{props.lastChecked
              ? new Date(props.lastChecked).toLocaleString('en-IN')
              : 'not yet'}</b></span>
            <span>Auto-refresh: <b>every 30 min while open</b> + on tab return; hosted data refreshed <b>every 6 hours</b> by GitHub Actions</span>
            <span>Sources in scope: <b>{k.sourcesLive}</b> · company-direct listings: <b>{k.companyDirect.toLocaleString('en-IN')}</b></span>
            <span>Status: <b>{props.checking ? 'checking now…' : 'live radar on'}</b></span>
          </div>
          <p className="sub">Per-source counts are in Source contribution above. Department, eligibility, work mode and stipend conversion are inferred/approx — confirm on the official posting.</p>
        </section>
      </div>
    </div>
  );
}
