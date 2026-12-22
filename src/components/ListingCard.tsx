import { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform, useReducedMotion } from 'framer-motion';
import {
  Listing, MatchResult, DEPARTMENTS, DEPARTMENT_LABELS, EDUCATION_LABELS,
  departmentOf, daysUntil, deadlineUrgency, isNewToday,
} from '../lib/engine';
import { timeAgo } from '../lib/profile';
import { Lang, t } from '../lib/i18n';
import {
  UiSettings, DEFAULT_UI, flagsFor, urgencyLabel, coldDm, linkedInReferrerUrl,
  stipendReviewsUrl, copySummary, whatsAppShareUrl, CardButtonId,
} from '../lib/v9';

export const MODE_LABEL = { remote: 'Work from home', hybrid: 'Hybrid', onsite: 'On-site' } as const;

export function EduBadge({ l }: { l: Listing }) {
  const levels = l.education ?? [];
  if (!levels.length) return null;
  return <span className="badge edu" title="Eligibility inferred from posting text — always confirm on the official posting">
    {levels.map((e) => EDUCATION_LABELS[e]).join(' · ')}</span>;
}

export type Scored = Listing & { match: MatchResult };

export interface CardExtras {
  ui?: UiSettings;
  profileName?: string;
  levelLabel?: string;
  focused?: boolean;
  flipSignal?: number;
  triageStatus?: 'hidden' | 'snoozed' | null;
  onAddSkill?: (skill: string) => void;
  onMarkApplied?: (l: Listing) => void;
  onSnooze?: (l: Listing) => void;
  onHide?: (l: Listing) => void;
  onRestore?: (l: Listing) => void;
  showToast?: (m: string) => void;
}

export default function ListingCard({ l, i = 0, lang, saved, inCompare, onOpen, onSave, onCompare, onShare, ...x }: {
  l: Scored; i?: number; lang: Lang; saved: boolean; inCompare: boolean;
  onOpen: (l: Listing) => void; onSave: (l: Listing) => void;
  onCompare: (l: Listing) => void; onShare: (l: Listing) => void;
} & CardExtras) {
  const ui = x.ui ?? DEFAULT_UI;
  const reduced = useReducedMotion();
  const tactile = ui.depth === 'tactile' && !reduced;
  const flat = ui.depth === 'flat' || !!reduced;
  const [flipped, setFlipped] = useState(false);
  const ref = useRef<HTMLElement | null>(null);

  // Keyboard F flips the focused card (signal increments in Find).
  const lastFlip = useRef(x.flipSignal ?? 0);
  useEffect(() => {
    if (x.focused && (x.flipSignal ?? 0) !== lastFlip.current) {
      lastFlip.current = x.flipSignal ?? 0;
      setFlipped((f) => !f);
    }
  }, [x.flipSignal, x.focused]);
  useEffect(() => {
    if (x.focused) ref.current?.scrollIntoView({ block: 'nearest', behavior: flat ? 'auto' : 'smooth' });
  }, [x.focused, flat]);

  // 3D tilt ±5deg + cursor glare
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(my, [0, 1], [5, -5]), { stiffness: 260, damping: 22 });
  const rotateY = useSpring(useTransform(mx, [0, 1], [-5, 5]), { stiffness: 260, damping: 22 });
  const glare = useTransform([mx, my], ([gx, gy]) =>
    `radial-gradient(420px circle at ${(gx as number) * 100}% ${(gy as number) * 100}%, rgba(255,255,255,.22), transparent 55%)`);
  const onPointerMove = (e: React.PointerEvent) => {
    if (!tactile || flipped) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  };
  const onPointerLeave = () => { mx.set(0.5); my.set(0.5); };

  const d = daysUntil(l.deadline);
  const urgency = deadlineUrgency(l.deadline);
  const flags = flagsFor(l);
  const holo = l.match.score >= 85;

  async function copyText(text: string, msg: string) {
    try { await navigator.clipboard.writeText(text); x.showToast?.(msg); }
    catch { x.showToast?.(text.slice(0, 120)); }
  }

  const pinnedBtn = (id: CardButtonId) => {
    switch (id) {
      case 'apply':
        return <a key={id} className="applybtn pushbtn" href={l.url} target="_blank" rel="noreferrer">{t(lang, 'apply')} Direct</a>;
      case 'referrer':
        return <a key={id} className="savebtn" style={{ textDecoration: 'none' }} target="_blank" rel="noreferrer"
          href={linkedInReferrerUrl(l)} title="Opens LinkedIn people search for this company (link-out, no scraping)">Find Referrer</a>;
      case 'stipend-reviews':
        return <a key={id} className="savebtn" style={{ textDecoration: 'none' }} target="_blank" rel="noreferrer"
          href={stipendReviewsUrl(l)} title="Opens AmbitionBox company search (link-out)">Stipend/Reviews</a>;
      case 'copy-summary':
        return <button key={id} className="savebtn" onClick={() => copyText(copySummary(l, l.match.score), 'Summary copied')}>Copy Summary</button>;
      case 'whatsapp':
        return <a key={id} className="savebtn" style={{ textDecoration: 'none' }} target="_blank" rel="noreferrer"
          href={whatsAppShareUrl(l)}>WhatsApp</a>;
    }
  };

  const front = (
    <>
      <div className="badges">
        <span className="badge kind">{l.kind === 'intern' ? 'INTERNSHIP' : l.kind === 'entry' ? 'ENTRY LEVEL' : 'JOB'}</span>
        <span className="badge dept" title="Department inferred from posting function/title — like LinkedIn job functions">
          {DEPARTMENTS.find((v) => v.id === departmentOf(l))?.icon} {DEPARTMENT_LABELS[departmentOf(l)]}
        </span>
        <EduBadge l={l} />
        <span className={`badge time ${urgency === 'today' || urgency === 'urgent' ? 'urgent' : urgency === 'soon' ? 'soon' : ''}`}>
          ⏱ {urgencyLabel(l)}
        </span>
        {isNewToday(l.postedAt) && <span className="badge new">NEW TODAY</span>}
        {l.companyDirect && <span className="badge direct">COMPANY-DIRECT</span>}
        {l.fresherFriendly && <span className="badge">FRESHER-FRIENDLY</span>}
        {!l.sample && <span className="badge">{l.source}</span>}
        {l.sample && <span className="badge sample">SAMPLE — not a real opening</span>}
        {x.triageStatus && <span className="badge soon">{x.triageStatus === 'hidden' ? 'HIDDEN' : 'SNOOZED 24H'}</span>}
      </div>
      <h3>{l.title}</h3>
      <div className="company">
        <a href={`#companies/${encodeURIComponent(l.company)}`}>{l.company}</a>
      </div>
      <div className="meta">
        <span>{l.location}</span>
        <span>{MODE_LABEL[l.workMode ?? 'onsite']}</span>
        {l.durationMonths ? <span>{l.durationMonths} months</span> : null}
        {l.stipend && <span>Stipend: {l.stipend}</span>}
        {l.postedAt && <span>Offer came {timeAgo(l.postedAt)}</span>}
        {d !== null && d >= 0 && <span>{d === 0 ? 'Closes today' : `${d} days left`}</span>}
      </div>
      <div className="matchrow">
        <div className="matchbar">
          <motion.i initial={{ width: flat ? `${l.match.score}%` : 0 }} animate={{ width: `${l.match.score}%` }}
            transition={{ duration: flat ? 0 : 0.7, ease: 'easeOut', delay: flat ? 0 : Math.min(i, 12) * 0.04 }} />
        </div>
        <div className="matchpct">{l.match.score}% match{holo ? ' ✨' : ''}</div>
      </div>
      {l.match.matched.length > 0 && <div className="meta">You have: {l.match.matched.join(', ')}</div>}
      <div className="cardactions">
        <motion.button whileTap={flat ? undefined : { scale: 0.94 }} className="savebtn pushbtn-soft" onClick={() => onOpen(l)}>{t(lang, 'details')}</motion.button>
        <motion.button whileTap={flat ? undefined : { scale: 0.94 }} className={`savebtn pushbtn-soft ${saved ? 'saved' : ''}`} onClick={() => onSave(l)}>
          {saved ? t(lang, 'saved') : t(lang, 'save')}
        </motion.button>
        <motion.button whileTap={flat ? undefined : { scale: 0.94 }} className={`savebtn pushbtn-soft ${inCompare ? 'incompare' : ''}`} onClick={() => onCompare(l)}>
          {inCompare ? 'In compare' : t(lang, 'compare')}
        </motion.button>
        <motion.button whileTap={flat ? undefined : { scale: 0.94 }} className="savebtn pushbtn-soft" aria-label={`Share ${l.title}`} onClick={() => onShare(l)}>{t(lang, 'share')}</motion.button>
        <button className="savebtn flipbtn" onClick={() => setFlipped(true)} aria-label={`Flip ${l.title} for intel`}>Flip for Intel ↻</button>
      </div>
      <div className="cardactions pinnedrow" aria-label="Pinned card buttons">
        {ui.cardButtons.map(pinnedBtn)}
      </div>
      {(x.onMarkApplied || x.onSnooze || x.onHide) && (
        <div className="triagerow" aria-label="Inbox-zero triage">
          {x.triageStatus
            ? <button className="triagebtn" onClick={() => x.onRestore?.(l)}>↩ Restore</button>
            : <>
                <button className="triagebtn" onClick={() => x.onMarkApplied?.(l)}>✓ Mark Applied</button>
                <button className="triagebtn" onClick={() => x.onSnooze?.(l)}>⏰ Snooze 24h</button>
                <button className="triagebtn" onClick={() => x.onHide?.(l)}>✕ Hide</button>
              </>}
        </div>
      )}
    </>
  );

  const back = (
    <div className="cardback-inner">
      <div className="badges">
        <span className="badge kind">INTEL</span>
        <span className="badge time">⏱ {urgencyLabel(l)}</span>
        <span className="badge">{l.match.score}% match</span>
      </div>
      <h3 style={{ marginBottom: 2 }}>{l.title}</h3>
      <div className="company">{l.company} · {l.location}</div>
      <div className="flaglist">
        {flags.filter((f) => f.kind === 'green').map((f) => (
          <div key={f.label} className="flag green">🟢 {f.label}</div>))}
        {flags.filter((f) => f.kind === 'red').map((f) => (
          <div key={f.label} className="flag red">🔴 {f.label}</div>))}
        {flags.length === 0 && <div className="flag">No strong flags either way — read the posting.</div>}
      </div>
      <div className="skillgap">
        <b>Skill-gap breakdown</b>
        <div className="meta">
          {l.match.matched.map((s) => <span key={s} className="skillchip have">✓ {s}</span>)}
          {l.match.missing.map((s) => (
            <button key={s} className="skillchip miss" title={`Add ${s} to my skills`}
              onClick={() => x.onAddSkill?.(s)}>+ {s}</button>
          ))}
          {!l.match.matched.length && !l.match.missing.length &&
            <span>No recognised skills in this posting.</span>}
        </div>
        {l.match.missing.length > 0 && <small>Tap a + skill to add it to your profile.</small>}
      </div>
      <div className="meta" style={{ margin: '10px 0' }}>
        <span>Source: {l.companyDirect ? `${l.source} (company-direct)` : l.source}</span>
        <span>Department: {DEPARTMENT_LABELS[departmentOf(l)]} (inferred)</span>
        <span>Stipend: {l.stipend ?? 'not listed'}</span>
        {l.durationMonths ? <span>Duration: {l.durationMonths} months</span> : null}
        <span>Match: dept {l.match.breakdown.department}/40 · skills {l.match.breakdown.skills}/35 ·
          education {l.match.breakdown.education}/15 · location {l.match.breakdown.location}/10</span>
      </div>
      <div className="cardactions">
        <button className="applybtn pushbtn" style={{ border: 0, cursor: 'pointer' }}
          onClick={() => copyText(coldDm(l, l.match.matched, x.profileName, x.levelLabel),
            'Cold DM copied — paste it to a referrer/recruiter')}>
          📋 Copy Cold DM / Referral Pitch
        </button>
        <button className="savebtn flipbtn" onClick={() => setFlipped(false)}>↩ Back</button>
      </div>
    </div>
  );

  return (
    <motion.article ref={ref as never}
      className={`card flipcard ${holo ? 'holo' : ''} ${x.focused ? 'kbd-focus' : ''}`}
      initial={flat ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay: flat ? 0 : Math.min(i, 12) * 0.04, type: 'spring', stiffness: 220, damping: 24 }}
      style={tactile && !flipped ? { rotateX, rotateY, transformPerspective: 900 } : undefined}
      onPointerMove={onPointerMove} onPointerLeave={onPointerLeave}>
      {tactile && !flipped && <motion.div className="glare" style={{ background: glare }} aria-hidden />}
      <motion.div className="flipinner"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={flat ? { duration: 0 } : { duration: 0.55, ease: [0.2, 0.7, 0.3, 1] }}>
        <div className="flipface flipfront" aria-hidden={flipped}>{front}</div>
        <div className="flipface flipback" aria-hidden={!flipped}>{back}</div>
      </motion.div>
    </motion.article>
  );
}
