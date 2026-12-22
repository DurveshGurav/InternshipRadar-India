import { useState } from 'react';
import { Ctx } from '../components/ctx';
import { PageShell } from '../components/ui';
import { AlertRule, DEFAULT_FILTERS, alertMatches } from '../lib/engine';
import { t } from '../lib/i18n';

export default function Alerts({ ctx }: { ctx: Ctx }) {
  const [form, setForm] = useState({ keyword: 'react', location: 'india' as AlertRule['location'], minMatch: 60 });
  return (
    <PageShell title={t(ctx.lang, 'alerts')}>
      <div className="panel">
        <h2>Deadline &amp; match alerts</h2>
        <p>Set a rule and Radar instantly shows how many current listings match it. While this page is open,
           Radar re-checks every 30 minutes and flags new offers. WhatsApp / Telegram delivery needs the
           backend (roadmap) — in-app alerts work today, no account needed.</p>
        <div className="filters">
          <input type="text" placeholder="Keyword e.g. react" value={form.keyword}
            onChange={(e) => setForm({ ...form, keyword: e.target.value })} />
          <select value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value as AlertRule['location'] })}>
            <option value="india">India</option><option value="remote">Remote</option><option value="all">Anywhere</option>
          </select>
          <label className="chip">Min match {form.minMatch}%
            <input type="range" min={0} max={100} step={10} value={form.minMatch}
              onChange={(e) => setForm({ ...form, minMatch: Number(e.target.value) })} />
          </label>
          <button className="bigbtn" onClick={() => {
            ctx.setAlerts((a) => [...a, { ...form, id: String(Date.now()) }]);
            ctx.showToast('Alert added — hits update live');
          }}>Add alert</button>
        </div>
        {ctx.alerts.length === 0
          ? <p>No alerts yet. Add your first one above.</p>
          : ctx.alerts.map((a) => {
              const hits = alertMatches(a, ctx.listings, ctx.skills, ctx.profile);
              return (
                <div className="titem" key={a.id}>
                  <b>“{a.keyword || 'anything'}” · {a.location} · ≥{a.minMatch}% match</b>
                  <small>{hits.length} listing{hits.length === 1 ? '' : 's'} match right now
                    {hits[0] ? ` — top: ${hits[0].title} at ${hits[0].company}` : ''}</small><br />
                  <div className="cardactions" style={{ marginTop: 8 }}>
                    <button className="ghostbtn" onClick={() => {
                      ctx.setFilters({ ...DEFAULT_FILTERS, query: a.keyword,
                        location: a.location === 'all' ? 'all' : a.location });
                      ctx.go('find');
                    }}>View matches</button>
                    <button className="ghostbtn"
                      onClick={() => ctx.setAlerts((x) => x.filter((y) => y.id !== a.id))}>Remove</button>
                  </div>
                </div>
              );
            })}
      </div>

      <div className="panel">
        <h2>Saved searches</h2>
        <p>One-tap re-apply of any filter combo. Save new ones from the Find page.</p>
        {ctx.savedSearches.length === 0
          ? <p>None yet. <button className="linkbtn" onClick={() => ctx.go('find')}>Go to Find →</button></p>
          : ctx.savedSearches.map((s) => (
            <div className="titem" key={s.id}>
              <b>{s.name}</b>
              <small>Saved {new Date(s.createdAt).toLocaleDateString('en-IN')}</small>
              <div className="cardactions" style={{ marginTop: 8 }}>
                <button className="ghostbtn" onClick={() => {
                  ctx.setFilters({ ...DEFAULT_FILTERS, ...s.filters }); ctx.go('find');
                }}>Apply search</button>
                <button className="ghostbtn"
                  onClick={() => ctx.setSavedSearches((x) => x.filter((y) => y.id !== s.id))}>Delete</button>
              </div>
            </div>
          ))}
      </div>

      {ctx.followed.length > 0 && (
        <div className="panel">
          <h2>★ Followed companies</h2>
          <div className="skillline">
            {ctx.followed.map((c) => (
              <button key={c} className="chip on" onClick={() => ctx.go('companies', c)}>{c} →</button>
            ))}
          </div>
        </div>
      )}
    </PageShell>
  );
}
