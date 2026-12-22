import { useState } from 'react';
import { motion } from 'framer-motion';
import { Ctx } from '../components/ctx';
import { PageShell } from '../components/ui';
import {
  STAGES, Stage, CHECKLIST_ITEMS, checklistProgress, toggleChecklist,
  daysUntil, setNotes,
} from '../lib/engine';
import { actionNeeded, applicationTimeline, timeAgo, waitingDays } from '../lib/profile';
import { t } from '../lib/i18n';

const STAGE_ICON: Record<Stage, string> = {
  Saved: '🔖', Applied: '📨', 'OA / Assignment': '📝', Interview: '🎤', Offer: '🎉', Rejected: '✕',
};

export default function Tracker({ ctx }: { ctx: Ctx }) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [view, setView] = useState<'kanban' | 'list'>(() => {
    try { return localStorage.getItem('ir-tracker-view') === 'list' ? 'list' : 'kanban'; }
    catch { return 'kanban'; }
  });
  const setViewPersist = (v: 'kanban' | 'list') => {
    setView(v);
    try { localStorage.setItem('ir-tracker-view', v); } catch {}
  };
  const [overStage, setOverStage] = useState<Stage | null>(null);
  const actions = actionNeeded(ctx.tracked, ctx.byId);

  if (ctx.tracked.length === 0) {
    return (
      <PageShell title={t(ctx.lang, 'tracker')}>
        <div className="empty"><div className="emptyicon">◎</div>
          Nothing tracked yet.<br />Tap Save on any internship and it lands here with an application checklist.
          <div style={{ marginTop: 14 }}>
            <button className="bigbtn" onClick={() => ctx.go('find')}>{t(ctx.lang, 'findBtn')}</button>
          </div>
        </div>
      </PageShell>
    );
  }
  return (
    <PageShell title={t(ctx.lang, 'tracker')}>
      <p className="sub" style={{ marginTop: -6 }}>
        Drag cards between stages (or use ◀ ▶ on phone). Moving to <b>Offer 🎉</b> celebrates!
      </p>
      {actions.length > 0 && (
        <section className="panel actionpanel" aria-label="Action needed">
          <h2>⏰ Action needed</h2>
          {actions.map((a) => (
            <div className="actionrow" key={`${a.kind}-${a.listingId}`}>
              <span className={`badge ${a.urgency >= 3 ? 'urgent' : 'soon'}`}>{a.kind.replace('-', ' ')}</span>
              <div><b>{a.title}</b>{a.company ? ` · ${a.company}` : ''}<br /><span>{a.message}</span></div>
            </div>
          ))}
        </section>
      )}
      <div className="settingsrow" style={{ marginBottom: 12 }}>
        <div className="viewtoggle" role="group" aria-label="Tracker view">
          <button className={`ghostbtn ${view === 'kanban' ? 'on' : ''}`}
            onClick={() => setViewPersist('kanban')}>🧱 Kanban board</button>
          <button className={`ghostbtn ${view === 'list' ? 'on' : ''}`}
            onClick={() => setViewPersist('list')}>☰ List view</button>
        </div>
        <button className="ghostbtn" onClick={ctx.exportCsv}>Export applications (CSV)</button>
        <button className="ghostbtn" onClick={ctx.exportBackup}>Export JSON Backup</button>
        <span className="sub">Opens in Excel / Google Sheets — handy for placement-cell records.</span>
      </div>
      <div className={`board ${view === 'list' ? 'board-list' : 'board-kanban'}`}>
        {STAGES.map((stage) => (
          <div className={`col ${overStage === stage ? 'dragover' : ''} ${stage === 'Offer' ? 'offercol' : ''}`}
            key={stage}
            onDragOver={(e) => { e.preventDefault(); setOverStage(stage); }}
            onDragLeave={() => setOverStage(null)}
            onDrop={(e) => {
              e.preventDefault(); setOverStage(null);
              const id = e.dataTransfer.getData('text/plain') || dragId;
              if (id) ctx.moveStage(id, stage);
              setDragId(null);
            }}>
            <h3>{STAGE_ICON[stage]} {stage} ({ctx.tracked.filter((x) => x.stage === stage).length})</h3>
            {ctx.tracked.filter((x) => x.stage === stage).map((item) => {
              const l = ctx.byId.get(item.listingId);
              const done = ctx.checklists[item.listingId] ?? [];
              const pct = checklistProgress(done);
              const d = l ? daysUntil(l.deadline) : null;
              const idx = STAGES.indexOf(item.stage);
              return (
                <motion.div className="titem" key={item.listingId} layout
                  draggable
                  onDragStart={(e) => {
                    const de = e as unknown as React.DragEvent;
                    de.dataTransfer?.setData('text/plain', item.listingId);
                    setDragId(item.listingId);
                  }}
                  onDragEnd={() => { setDragId(null); setOverStage(null); }}>
                  <b>{l?.title ?? 'Listing no longer in feed'}</b>
                  <small>{l ? `${l.company} · ${l.location}` : ''}<br />
                    Added {new Date(item.addedAt).toLocaleDateString('en-IN')}
                    {d !== null && d >= 0 ? ` · ${d === 0 ? 'closes today' : `${d} days to deadline`}` : ''}</small>
                  <div className="stagebtns">
                    <button className="ghostbtn" disabled={idx === 0} aria-label="Move to previous stage"
                      onClick={() => ctx.moveStage(item.listingId, STAGES[idx - 1])}>◀</button>
                    <select value={item.stage} aria-label="Application stage"
                      onChange={(e) => ctx.moveStage(item.listingId, e.target.value as Stage)}>
                      {STAGES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                    <button className="ghostbtn" disabled={idx === STAGES.length - 1} aria-label="Move to next stage"
                      onClick={() => ctx.moveStage(item.listingId, STAGES[idx + 1])}>▶</button>
                  </div>
                  <input type="text" placeholder="Notes (referral, HR name…)" value={item.notes}
                    onChange={(e) => ctx.setTracked((items) => setNotes(items, item.listingId, e.target.value))} />
                  <div className="timingbox">
                    <small><b>Offer timing</b>
                      {l?.postedAt ? ` · offer came ${timeAgo(l.postedAt)} (${new Date(l.postedAt).toLocaleDateString('en-IN')})` : ''}
                      {waitingDays(item) !== null ? ` · waiting ${waitingDays(item)} days` : ''}</small>
                    {([['appliedAt', 'Applied on'], ['interviewAt', 'Interview date/time'],
                       ['followUpAt', 'Follow-up reminder'], ['offerAt', 'Offer received on'],
                       ['joiningDate', 'Joining date']] as const).map(([key, label]) => (
                      <label key={key}>{label}
                        <input type={key === 'interviewAt' ? 'datetime-local' : 'date'}
                          value={(item[key] ?? '').slice(0, key === 'interviewAt' ? 16 : 10)}
                          onChange={(e) => ctx.setTracked((items) => items.map((i) =>
                            i.listingId === item.listingId ? { ...i, [key]: e.target.value || undefined } : i))} />
                      </label>
                    ))}
                    <label>Stipend offered
                      <input type="text" placeholder="e.g. ₹15,000/month" value={item.offerStipend ?? ''}
                        onChange={(e) => ctx.setTracked((items) => items.map((i) =>
                          i.listingId === item.listingId ? { ...i, offerStipend: e.target.value } : i))} />
                    </label>
                    <div className="timeline">
                      {applicationTimeline(item, l).map((ev, i) => (
                        <div className="tlevent" key={i}>
                          <span className="tldot" />
                          <div><b>{ev.label}</b>
                            <small>{new Date(ev.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                              {ev.detail ? ` · ${ev.detail}` : ''}</small></div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="checklist">
                    <small><b>Application checklist — {pct}% done</b></small>
                    <div className="progress"><i style={{ width: `${pct}%` }} /></div>
                    {CHECKLIST_ITEMS.map((ci, i) => (
                      <label key={ci} className={done[i] ? 'done' : ''}>
                        <input type="checkbox" checked={!!done[i]}
                          onChange={() => ctx.setChecklists((c) => ({ ...c, [item.listingId]: toggleChecklist(done, i) }))} />
                        {ci}
                      </label>
                    ))}
                  </div>
                  {l && <a href={l.url} target="_blank" rel="noreferrer"
                    style={{ color: 'var(--accent)', fontWeight: 700, display: 'inline-block', marginTop: 8 }}>Open posting</a>}
                </motion.div>
              );
            })}
            {ctx.tracked.filter((x) => x.stage === stage).length === 0 &&
              <p className="sub colhint">Drop cards here</p>}
          </div>
        ))}
      </div>
    </PageShell>
  );
}
