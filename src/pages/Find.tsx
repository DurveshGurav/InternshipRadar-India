import { Ctx } from '../components/ctx';
import { PageShell, SkeletonCards } from '../components/ui';
import ListingCard from '../components/ListingCard';
import {
  ALL_SKILLS, DEFAULT_FILTERS, DEPARTMENTS, DEPARTMENT_LABELS, EDUCATION_LABELS,
  EducationLevel, Filters, daysUntil, deadlineUrgency, makeSavedSearch, INDIA_STATES,
  withStateFilter, withCityFilter,
} from '../lib/engine';
import { t } from '../lib/i18n';
import { useEffect, useMemo, useState } from 'react';
import {
  QuickPill, matchesQuickPill, inPanicMode, triageStatus, triageCount, keyAction,
} from '../lib/v9';

const LEVELS: EducationLevel[] = ['12th', 'diploma', 'degree', 'pg', 'any'];

export default function Find({ ctx }: { ctx: Ctx }) {
  const { lang, filters, setFilters } = ctx;
  const [quick, setQuick] = useState<QuickPill[]>([]);
  const [panic, setPanic] = useState(false);
  const [showTriaged, setShowTriaged] = useState(false);
  const [focusIdx, setFocusIdx] = useState(-1);
  const [flipSignal, setFlipSignal] = useState(0);
  const triaged = triageCount(ctx.triage);
  const results = useMemo(() => ctx.results.filter((l) => {
    if (!showTriaged && triageStatus(ctx.triage, l.id)) return false;
    if (panic && !inPanicMode(l, l.match.score, ctx.trackedIds)) return false;
    return quick.every((pill) => matchesQuickPill(l, pill));
  }), [ctx.results, ctx.triage, ctx.trackedIds, panic, quick, showTriaged]);
  const toggleQuick = (pill: QuickPill) =>
    setQuick((cur) => cur.includes(pill) ? cur.filter((x) => x !== pill) : [...cur, pill]);

  // Keyboard: J/K next/prev, F flip, S save, A apply (not while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
      const action = keyAction(e.key, typing);
      if (!action || e.metaKey || e.ctrlKey || e.altKey) return;
      const shown = results.slice(0, 60);
      if (!shown.length) return;
      if (action === 'next') { e.preventDefault(); setFocusIdx((i) => Math.min(shown.length - 1, i + 1)); }
      else if (action === 'prev') { e.preventDefault(); setFocusIdx((i) => Math.max(0, i - 1)); }
      else if (focusIdx >= 0 && shown[focusIdx]) {
        if (action === 'flip') setFlipSignal((n) => n + 1);
        else if (action === 'save') ctx.toggleSave(shown[focusIdx]);
        else if (action === 'apply') window.open(shown[focusIdx].url, '_blank', 'noreferrer');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const filtersActive = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  return (
    <PageShell title={t(lang, 'find')}>
      <form className="searchrow" style={{ marginBottom: 12 }} onSubmit={(e) => e.preventDefault()}>
        <input type="search" placeholder={t(lang, 'searchPlaceholder')} aria-label="Search internships"
          value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} />
        {filters.query && <button type="button" className="ghostbtn"
          onClick={() => setFilters({ ...filters, query: '' })}>✕ Clear</button>}
      </form>

      <div className="quickrow" aria-label="Quick filters and pinned presets">
        {ctx.savedSearches.filter((s) => s.pinned).map((s) => (
          <button key={s.id} className="chip pinnedchip"
            onClick={() => { setFilters({ ...DEFAULT_FILTERS, ...s.filters }); ctx.showToast(`Applied: ${s.name}`); }}>
            📌 {s.name}</button>
        ))}
        <button className={`quickpill ${quick.includes('direct-apply') ? 'on' : ''}`}
          aria-pressed={quick.includes('direct-apply')} onClick={() => toggleQuick('direct-apply')}>⚡ 2-Min Direct Apply</button>
        <button className={`quickpill ${quick.includes('paid') ? 'on' : ''}`}
          aria-pressed={quick.includes('paid')} onClick={() => toggleQuick('paid')}>💰 Paid Only</button>
        <button className={`quickpill ${quick.includes('remote') ? 'on' : ''}`}
          aria-pressed={quick.includes('remote')} onClick={() => toggleQuick('remote')}>🏠 Remote / WFH</button>
        <button className={`quickpill panic ${panic ? 'on' : ''}`} aria-pressed={panic}
          title="Only saved or 70%+ match roles closing within 72 hours"
          onClick={() => setPanic(!panic)}>🚨 Deadline Panic Mode</button>
        <button className={`quickpill ${showTriaged ? 'on' : ''}`} aria-pressed={showTriaged}
          onClick={() => setShowTriaged(!showTriaged)}>
          {showTriaged ? 'Hide triaged' : `Show Hidden / Snoozed${triaged ? ` (${triaged})` : ''}`}</button>
        <button className="quickpill" onClick={() => {
          const s = { ...makeSavedSearch(filters), pinned: true };
          ctx.setSavedSearches((x) => [s, ...x].slice(0, 12));
          ctx.showToast(`📌 Pinned filter preset: ${s.name}`);
        }}>+ Save Current Filter</button>
        <span className="sub kbdhint">⌨️ J/K move · F flip · S save · A apply</span>
      </div>

      {panic && (
        <p className="notice" role="status">🚨 <b>Deadline Panic Mode:</b> showing only saved or 70%+ match
          roles closing within 72 hours ({results.length} right now). Apply first, polish later.</p>
      )}

      {ctx.sinceVisit.length > 0 && (
        <section aria-label="New since your last visit">
          <h2 className="sectionhead">New since your last visit <span className="sub">({ctx.sinceVisit.length} India listings posted after you left)</span></h2>
          <div className="closingrow">
            {ctx.sinceVisit.map((l) => (
              <button key={l.id} className="closingcard newcard" onClick={() => ctx.setDetail(l)}>
                <b>{l.title}</b><span>{l.company} · {l.location}</span>
                {l.stipend && <span>{l.stipend}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      {ctx.soon.length > 0 && (
        <section aria-label="Closing soon">
          <h2 className="sectionhead">{t(lang, 'closingSoon')} <span className="sub">— apply before these deadlines</span></h2>
          <div className="closingrow">
            {ctx.soon.map((l) => {
              const d = daysUntil(l.deadline);
              return (
                <button key={l.id} className="closingcard" onClick={() => ctx.setDetail(l)}>
                  <b>{l.title}</b><span>{l.company} · {l.location}</span>
                  <span className={`badge ${deadlineUrgency(l.deadline) === 'urgent' || deadlineUrgency(l.deadline) === 'today' ? 'urgent' : 'soon'}`}>
                    {d === 0 ? 'Closes today' : `${d} day${d === 1 ? '' : 's'} left`}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <div className="savedrow">
        <span className="filterlabel">Saved searches:</span>
        {ctx.savedSearches.length === 0 && <span className="sub">none yet — set filters, then save them for one-tap access</span>}
        {ctx.savedSearches.map((s) => (
          <span key={s.id} className="chip savedchip">
            <button onClick={() => { setFilters({ ...DEFAULT_FILTERS, ...s.filters }); ctx.showToast(`Applied: ${s.name}`); }}>{s.name}</button>
            <button aria-label={`${s.pinned ? 'Unpin' : 'Pin'} saved search ${s.name}`}
              title={s.pinned ? 'Unpin from top bar' : 'Pin to top bar'}
              onClick={() => ctx.setSavedSearches((x) => x.map((y) => y.id === s.id ? { ...y, pinned: !y.pinned } : y))}>
              {s.pinned ? '📌' : '📍'}</button>
            <button aria-label={`Delete saved search ${s.name}`}
              onClick={() => ctx.setSavedSearches((x) => x.filter((y) => y.id !== s.id))}>✕</button>
          </span>
        ))}
        <button className="ghostbtn" onClick={() => {
          const s = makeSavedSearch(filters);
          ctx.setSavedSearches((x) => [s, ...x].slice(0, 12));
          ctx.showToast(`Saved search: ${s.name}`);
        }}>Save current search</button>
      </div>

      <div className="filters">
        {([['india', t(lang, 'indiaOnly')], ['remote', 'Remote'], ['all', 'All places']] as const).map(([v, label]) => (
          <button key={v} className={`ghostbtn ${filters.location === v ? 'on' : ''}`}
            onClick={() => setFilters({ ...filters, location: v })}>{label}</button>
        ))}
        <button className={`ghostbtn ${filters.directOnly ? 'on' : ''}`}
          onClick={() => setFilters({ ...filters, directOnly: !filters.directOnly })}>Company-direct only</button>
        <button className={`ghostbtn ${filters.fresherOnly ? 'on' : ''}`}
          onClick={() => setFilters({ ...filters, fresherOnly: !filters.fresherOnly })}>Fresher-friendly</button>
        {filters.state !== 'all' && (
          <button className="ghostbtn on" onClick={() => setFilters({ ...filters, state: 'all' })}>
            📍 {filters.state} ✕</button>
        )}
        <select aria-label="State" value={filters.state}
          onChange={(e) => setFilters(withStateFilter(filters, e.target.value))}>
          <option value="all">All states</option>
          {INDIA_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Education level" value={filters.education}
          onChange={(e) => setFilters({ ...filters, education: e.target.value as Filters['education'] })}>
          <option value="all">All education levels</option>
          {LEVELS.map((l) => <option key={l} value={l}>Open to {EDUCATION_LABELS[l]}</option>)}
        </select>
        <select aria-label="Work mode" value={filters.workMode}
          onChange={(e) => setFilters({ ...filters, workMode: e.target.value as Filters['workMode'] })}>
          <option value="all">WFH / Hybrid / On-site</option>
          <option value="remote">Work from home</option>
          <option value="hybrid">Hybrid</option>
          <option value="onsite">On-site</option>
        </select>
        <select aria-label="City" value={filters.city} onChange={(e) => setFilters(withCityFilter(filters, e.target.value))}>
          <option value="all">All cities</option>
          {ctx.cities.map((c) => <option key={c.city} value={c.city}>{c.city} ({c.count})</option>)}
        </select>
        <select aria-label="Role type" value={filters.kind} onChange={(e) => setFilters({ ...filters, kind: e.target.value as Filters['kind'] })}>
          <option value="all">Intern + entry + jobs</option>
          <option value="intern">Internships only</option>
          <option value="entry">Intern + entry level</option>
        </select>
        <select aria-label="Department" value={filters.department}
          onChange={(e) => setFilters({ ...filters, department: e.target.value as Filters['department'] })}>
          <option value="all">All departments</option>
          {DEPARTMENTS.map((d) => {
            const c = ctx.deptCounts.find((x) => x.id === d.id);
            return <option key={d.id} value={d.id}>{d.icon} {d.label}{c ? ` (${c.indiaCount} India)` : ''}</option>;
          })}
        </select>
        <select aria-label="Skill refinement" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
          <option value="all">Skill refinement (optional)</option>
          {ALL_SKILLS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Duration" value={filters.maxDuration}
          onChange={(e) => setFilters({ ...filters, maxDuration: Number(e.target.value) })}>
          <option value={0}>Any duration</option>
          <option value={2}>Up to 2 months</option>
          <option value={3}>Up to 3 months</option>
          <option value={6}>Up to 6 months</option>
          <option value={12}>Up to 12 months</option>
        </select>
        <select aria-label="Freshness" value={filters.freshDays} onChange={(e) => setFilters({ ...filters, freshDays: Number(e.target.value) })}>
          <option value={0}>Any time</option><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option>
        </select>
        <select aria-label="Sort" value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value as Filters['sort'] })}>
          <option value="match">Sort: best match (India first)</option>
          <option value="newest">Sort: newest (India first)</option>
          <option value="stipend">Sort: highest stipend</option>
          <option value="deadline">Sort: closing soonest</option>
        </select>
        <label className="chip">
          Min stipend ₹{filters.minStipend.toLocaleString('en-IN')}/month
          <input type="range" min={0} max={50000} step={5000} value={filters.minStipend}
            aria-label="Minimum stipend per month"
            onChange={(e) => setFilters({ ...filters, minStipend: Number(e.target.value) })} />
        </label>
        <label className="chip">
          <input type="checkbox" checked={filters.paidOnly}
            onChange={(e) => setFilters({ ...filters, paidOnly: e.target.checked })} /> Stipend listed
        </label>
        {filtersActive && (
          <button className="ghostbtn" onClick={() => setFilters(DEFAULT_FILTERS)}>{t(lang, 'clearFilters')}</button>
        )}
      </div>

      <div className="companyrow" aria-label="Filter by company">
        <button className={`chip ${filters.company === 'all' ? 'on' : ''}`}
          onClick={() => setFilters({ ...filters, company: 'all' })}>All companies</button>
        {ctx.companies.map((c) => (
          <button key={c.company} className={`chip ${filters.company === c.company ? 'on' : ''}`}
            onClick={() => setFilters({ ...filters, company: filters.company === c.company ? 'all' : c.company })}>
            {ctx.followed.includes(c.company) ? '★ ' : ''}{c.company} · {c.count}
          </button>
        ))}
      </div>

      <p className="sub" style={{ margin: '4px 0 12px' }}>
        {results.length} listings match
        {filters.department !== 'all' ? ` in ${DEPARTMENT_LABELS[filters.department]}` : ''}
        {filters.state !== 'all' ? ` in ${filters.state}` : ''}
        {filters.query ? ` for “${filters.query}” (typo-tolerant)` : ''}
        {' '}· India ranked first · department + eligibility inferred, confirm on the official page
      </p>

      {ctx.checking && ctx.listings.every((l) => l.sample)
        ? <SkeletonCards />
        : results.length === 0
          ? <div className="empty">
              <div className="emptyicon">◎</div>
              No listings match those filters yet.<br />
              Try “All places”, a lower stipend, or clear the search. Radar keeps checking every 30 minutes.
              {filtersActive && <div style={{ marginTop: 12 }}>
                <button className="bigbtn" onClick={() => setFilters(DEFAULT_FILTERS)}>Clear all filters</button>
              </div>}
            </div>
          : <div className="grid">
              {results.slice(0, 60).map((l, i) => (
                <ListingCard key={l.id} l={l} i={i} lang={lang}
                  saved={ctx.trackedIds.has(l.id)} inCompare={ctx.compareIds.includes(l.id)}
                  onOpen={ctx.setDetail} onSave={ctx.toggleSave}
                  onCompare={ctx.toggleCompare} onShare={ctx.shareListing}
                  {...ctx.cardExtras(l)} focused={i === focusIdx} flipSignal={flipSignal} />
              ))}
            </div>}
      {results.length > 60 && <p className="sub" style={{ textAlign: 'center', marginTop: 14 }}>
        Showing best 60 of {results.length} — add a filter to narrow down.</p>}

      {ctx.gaps.length > 0 && (
        <section className="panel" style={{ marginTop: 22 }} aria-label="Skill gap roadmap">
          <h2>Your skill-gap roadmap</h2>
          <p>Skills most asked for in your top matches that you have not added yet. Learn these first to unlock more matches.</p>
          {ctx.gaps.map((g) => (
            <div className="gaprow" key={g.skill}>
              <span className="skill">{g.skill}</span>
              <span className="bar"><i style={{ width: `${Math.min(100, g.share * 2)}%` }} /></span>
              <span className="n">{g.count} listings · {g.share}%</span>
              <button className="ghostbtn" onClick={() => {
                ctx.setSkills((cur) => cur.includes(g.skill) ? cur : [...cur, g.skill]);
                ctx.showToast(`${g.skill} added to your skills`);
              }}>I know this</button>
            </div>
          ))}
        </section>
      )}
    </PageShell>
  );
}
