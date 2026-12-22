import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Ctx } from '../components/ctx';
import { PageShell, CountUp } from '../components/ui';
import ListingCard, { Scored } from '../components/ListingCard';
import { companyCounts, matchScore, departmentOf, DEPARTMENT_LABELS, DEFAULT_FILTERS } from '../lib/engine';
import { t } from '../lib/i18n';

export default function Companies({ ctx, param }: { ctx: Ctx; param: string | null }) {
  const [q, setQ] = useState('');
  const all = useMemo(() => companyCounts(ctx.listings), [ctx.listings]);

  if (param) {
    const rows = ctx.listings.filter((l) => l.company === param);
    const scored: Scored[] = rows
      .map((l) => ({ ...l, match: matchScore(l, ctx.skills, ctx.profile) }))
      .sort((a, b) => Number(b.india) - Number(a.india) || b.match.score - a.match.score);
    const depts = [...new Set(rows.map((l) => DEPARTMENT_LABELS[departmentOf(l)]))];
    const cities = [...new Set(rows.map((l) => l.location))].slice(0, 6);
    const following = ctx.followed.includes(param);
    return (
      <PageShell title={param} crumb={param}>
        <p className="sub" style={{ marginTop: -6 }}>
          <a href="#companies">← All companies</a>
        </p>
        <section className="panel companyhead">
          <div className="companyavatar" aria-hidden>{param.slice(0, 1).toUpperCase()}</div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h2 style={{ margin: 0 }}>{param}</h2>
            <p className="sub" style={{ margin: '4px 0' }}>
              <CountUp value={rows.length} /> live listings · {rows.filter((l) => l.india).length} India ·{' '}
              {rows.filter((l) => l.kind === 'intern').length} internships
              {rows.some((l) => l.companyDirect) ? ' · company-direct career page ✓' : ''}
            </p>
            <p className="sub" style={{ margin: 0 }}>
              Departments: {depts.join(', ') || '—'}<br />Locations: {cities.join(' · ') || '—'}
            </p>
          </div>
          <motion.button whileTap={{ scale: 0.94 }}
            className={`bigbtn ${following ? 'following' : ''}`}
            onClick={() => ctx.toggleFollow(param)}>
            {following ? t(ctx.lang, 'following') : `★ ${t(ctx.lang, 'follow')}`}
          </motion.button>
        </section>
        {rows.length === 0
          ? <div className="empty">No live listings from {param} right now. Follow the company and check back — Radar refreshes every 6 hours.</div>
          : <div className="grid">
              {scored.slice(0, 30).map((l, i) => (
                <ListingCard key={l.id} l={l} i={i} lang={ctx.lang}
                  saved={ctx.trackedIds.has(l.id)} inCompare={ctx.compareIds.includes(l.id)}
                  onOpen={ctx.setDetail} onSave={ctx.toggleSave}
                  onCompare={ctx.toggleCompare} onShare={ctx.shareListing} {...ctx.cardExtras(l)} />
              ))}
            </div>}
      </PageShell>
    );
  }

  const shown = all.filter((c) => c.company.toLowerCase().includes(q.trim().toLowerCase()));
  const followedRows = all.filter((c) => ctx.followed.includes(c.company));
  const card = (c: { company: string; count: number; direct: boolean }, i: number) => {
    const rows = ctx.listings.filter((l) => l.company === c.company);
    return (
      <motion.div key={c.company} className="companycard"
        initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: Math.min(i, 16) * 0.03 }} whileHover={{ y: -3 }}>
        <div className="companyavatar" aria-hidden>{c.company.slice(0, 1).toUpperCase()}</div>
        <b>{c.company}</b>
        <span className="sub">{c.count} listings · {rows.filter((l) => l.india).length} India ·{' '}
          {rows.filter((l) => l.kind === 'intern').length} intern</span>
        {c.direct && <span className="badge direct">COMPANY-DIRECT</span>}
        <div className="cardactions">
          <button className="savebtn" onClick={() => ctx.go('companies', c.company)}>{t(ctx.lang, 'viewListings')}</button>
          <button className={`savebtn ${ctx.followed.includes(c.company) ? 'saved' : ''}`}
            onClick={() => ctx.toggleFollow(c.company)}>
            {ctx.followed.includes(c.company) ? '★ ' + t(ctx.lang, 'following') : '☆ ' + t(ctx.lang, 'follow')}
          </button>
        </div>
      </motion.div>
    );
  };
  return (
    <PageShell title={t(ctx.lang, 'companies')}>
      <p className="sub" style={{ marginTop: -6 }}>
        {all.length} companies hiring right now. Follow (★) the ones you love — they are saved on this device.
      </p>
      <div className="searchrow" style={{ marginBottom: 14 }}>
        <input type="search" placeholder="Search company… e.g. Swiggy" aria-label="Search companies"
          value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="ghostbtn" onClick={() => {
          ctx.setFilters({ ...DEFAULT_FILTERS }); ctx.go('find');
        }}>All listings</button>
      </div>
      {followedRows.length > 0 && !q && (
        <>
          <h2 className="sectionhead">★ Companies you follow ({followedRows.length})</h2>
          <div className="companygrid">{followedRows.map(card)}</div>
        </>
      )}
      <h2 className="sectionhead">{q ? `${shown.length} matching` : 'Most hiring'}</h2>
      {shown.length === 0
        ? <div className="empty">No company matches “{q}” in the current feed.</div>
        : <div className="companygrid">{shown.slice(0, 60).map(card)}</div>}
    </PageShell>
  );
}
