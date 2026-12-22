// InternshipRadar v9 — tactile UI settings, flip-card intel, urgency,
// panic mode, inbox-zero triage, card-button actions, JSON backup.
// Pure functions only (no DOM) so every rule is unit-testable.
import {
  Listing, Filters, DEFAULT_FILTERS, TrackedItem, parseStipendMonthlyInr,
  shareText, whatsAppShareUrl,
} from './engine';

// ---------- customization ----------
export type ThemeId = 'midnight' | 'amoled' | 'paper' | 'emerald';
export type DepthMode = 'tactile' | 'glass' | 'flat';
export type CardButtonId = 'apply' | 'referrer' | 'stipend-reviews' | 'copy-summary' | 'whatsapp';

export const THEMES: { id: ThemeId; label: string; dark: boolean }[] = [
  { id: 'midnight', label: '🌌 Midnight Navy', dark: true },
  { id: 'amoled', label: '⬛ AMOLED Pitch Black', dark: true },
  { id: 'paper', label: '📄 Paper Daylight', dark: false },
  { id: 'emerald', label: '💚 Cyber Emerald', dark: true },
];
export const DEPTHS: { id: DepthMode; label: string; hint: string }[] = [
  { id: 'tactile', label: '🧊 3D Tactile', hint: 'Full tilt, glare & push buttons' },
  { id: 'glass', label: '🪟 Soft Glass', hint: 'Frosted surfaces, gentle motion' },
  { id: 'flat', label: '▭ Flat Minimal', hint: 'Zero shadows, zero motion' },
];
export const CARD_BUTTONS: { id: CardButtonId; label: string }[] = [
  { id: 'apply', label: 'Apply Direct' },
  { id: 'referrer', label: 'Find LinkedIn Referrer' },
  { id: 'stipend-reviews', label: 'Check Stipend/Reviews' },
  { id: 'copy-summary', label: 'Copy Summary' },
  { id: 'whatsapp', label: 'Share on WhatsApp' },
];

export interface UiSettings {
  theme: ThemeId;
  depth: DepthMode;
  cardButtons: CardButtonId[]; // top-3 pinned
}
export const DEFAULT_UI: UiSettings = {
  theme: 'midnight', depth: 'tactile', cardButtons: ['apply', 'referrer', 'whatsapp'],
};

export function normalizeUi(raw: Partial<UiSettings> | null | undefined): UiSettings {
  const theme = THEMES.some((t) => t.id === raw?.theme) ? raw!.theme! : DEFAULT_UI.theme;
  const depth = DEPTHS.some((d) => d.id === raw?.depth) ? raw!.depth! : DEFAULT_UI.depth;
  const valid = (raw?.cardButtons ?? []).filter(
    (b): b is CardButtonId => CARD_BUTTONS.some((c) => c.id === b));
  const deduped = [...new Set(valid)].slice(0, 3);
  return { theme, depth, cardButtons: deduped.length ? deduped : [...DEFAULT_UI.cardButtons] };
}

/** Toggle a pinned card button, keeping max 3 (oldest drops out). */
export function toggleCardButton(cur: CardButtonId[], id: CardButtonId): CardButtonId[] {
  if (cur.includes(id)) return cur.filter((b) => b !== id);
  return [...cur, id].slice(-3);
}

// ---------- flip-card intel: green / red flags ----------
export interface Flag { kind: 'green' | 'red'; label: string }

const UNPAID_RE = /unpaid|no stipend|without stipend|performance[- ]based (only|pay|stipend)|incentive[- ]only|commission[- ]only/i;

export function isPaidVerified(l: Listing): boolean {
  if (UNPAID_RE.test(`${l.stipend ?? ''} ${l.description}`)) return false;
  const monthly = l.salaryMonthlyInr ?? parseStipendMonthlyInr(l.stipend);
  return monthly !== null && monthly > 0;
}
export function isUnpaidRisk(l: Listing): boolean {
  return UNPAID_RE.test(`${l.stipend ?? ''} ${l.description.slice(0, 800)}`);
}

export function flagsFor(l: Listing, now = Date.now()): Flag[] {
  const flags: Flag[] = [];
  if (l.companyDirect) flags.push({ kind: 'green', label: 'Direct career page — apply to the company, no middleman' });
  if (l.postedAt && now - new Date(l.postedAt).getTime() < 24 * 3600_000
      && now - new Date(l.postedAt).getTime() >= 0) {
    flags.push({ kind: 'green', label: 'Posted <24h ago — early applicants get seen first' });
  }
  if (isPaidVerified(l)) flags.push({ kind: 'green', label: `Paid verified — ${l.stipend} as published` });
  if (l.fresherFriendly) flags.push({ kind: 'green', label: 'Fresher-friendly wording in the posting' });
  if (isUnpaidRisk(l)) flags.push({ kind: 'red', label: 'Unpaid / performance-only pay mentioned — read carefully' });
  else if (!l.stipend) flags.push({ kind: 'red', label: 'No stipend published — confirm pay before investing time' });
  if (l.deadline) {
    const ms = new Date(l.deadline).getTime() - now;
    if (ms >= 0 && ms < 72 * 3600_000) {
      flags.push({ kind: 'red', label: `Closing soon — ${urgencyLabel(l, now)}` });
    }
  }
  if (l.sample) flags.push({ kind: 'red', label: 'Sample card — not a real opening' });
  return flags;
}

// ---------- urgency & freshness ----------
/** "Closes in 14h" / "Closes in 2d" / "Posted 3h ago" / "Rolling" */
export function urgencyLabel(l: Listing, now = Date.now()): string {
  if (l.deadline) {
    const ms = new Date(l.deadline).getTime() - now;
    if (ms < 0) return 'Deadline passed';
    const h = Math.floor(ms / 3600_000);
    if (h < 1) return 'Closes in <1h';
    if (h < 48) return `Closes in ${h}h`;
    return `Closes in ${Math.ceil(h / 24)}d`;
  }
  if (l.postedAt) {
    const ms = now - new Date(l.postedAt).getTime();
    if (ms >= 0 && ms < 3600_000) return 'Posted <1h ago';
    if (ms >= 0 && ms < 48 * 3600_000) return `Posted ${Math.floor(ms / 3600_000)}h ago`;
    if (ms >= 0 && ms < 14 * 24 * 3600_000) return `Posted ${Math.floor(ms / (24 * 3600_000))}d ago`;
  }
  return 'Rolling';
}
export function isClosingWithin(l: Listing, hours: number, now = Date.now()): boolean {
  if (!l.deadline) return false;
  const ms = new Date(l.deadline).getTime() - now;
  return ms >= 0 && ms <= hours * 3600_000;
}

/** Deadline Panic Mode: saved OR high-match, closing within 72h. */
export function inPanicMode(
  l: Listing, matchScore: number, trackedIds: Set<string>, now = Date.now(),
): boolean {
  return isClosingWithin(l, 72, now) && (trackedIds.has(l.id) || matchScore >= 70);
}

// ---------- quick effort / mental-state pills ----------
export type QuickPill = 'direct-apply' | 'paid' | 'remote';
export function matchesQuickPill(l: Listing, pill: QuickPill): boolean {
  if (pill === 'direct-apply') return !!l.companyDirect && !!l.url && !l.sample;
  if (pill === 'paid') return isPaidVerified(l);
  return l.remote || (l.workMode ?? 'onsite') === 'remote';
}

// ---------- inbox-zero triage ----------
export interface TriageState {
  hidden: string[];
  snoozedUntil: Record<string, number>; // listingId -> epoch ms
}
export const EMPTY_TRIAGE: TriageState = { hidden: [], snoozedUntil: {} };
export const SNOOZE_MS = 24 * 3600_000;

export function triageHide(t: TriageState, id: string): TriageState {
  return { ...t, hidden: [...new Set([...t.hidden, id])] };
}
export function triageSnooze(t: TriageState, id: string, now = Date.now()): TriageState {
  return { ...t, snoozedUntil: { ...t.snoozedUntil, [id]: now + SNOOZE_MS } };
}
export function triageRestore(t: TriageState, id: string): TriageState {
  const snoozedUntil = { ...t.snoozedUntil };
  delete snoozedUntil[id];
  return { hidden: t.hidden.filter((x) => x !== id), snoozedUntil };
}
export function triageStatus(t: TriageState, id: string, now = Date.now()): 'hidden' | 'snoozed' | null {
  if (t.hidden.includes(id)) return 'hidden';
  if ((t.snoozedUntil[id] ?? 0) > now) return 'snoozed';
  return null;
}
export function triageCount(t: TriageState, now = Date.now()): number {
  return t.hidden.length + Object.values(t.snoozedUntil).filter((v) => v > now).length;
}

// ---------- cold DM / referral pitch ----------
export function coldDm(
  l: Listing, matchedSkills: string[], name?: string, levelLabel?: string,
): string {
  const who = name?.trim() ? `I'm ${name.trim()}` : "I'm a student";
  const level = levelLabel ? ` (${levelLabel})` : '';
  const skills = matchedSkills.length
    ? ` My relevant skills: ${matchedSkills.slice(0, 4).join(', ')}.`
    : '';
  return `Hi! ${who}${level}, and I just applied for the ${l.title} role at ${l.company} via your career page.${skills} ` +
    `I'd love a referral or a quick pointer on what the team values most for this role. ` +
    `Happy to share my resume/projects. Thank you for your time! — Posting: ${l.url}`;
}

// ---------- pinned card-button actions (honest link-outs) ----------
/** LinkedIn people search link-out — we don't scrape LinkedIn. */
export function linkedInReferrerUrl(l: Listing): string {
  const q = encodeURIComponent(`${l.company} recruiter OR talent acquisition OR hiring`);
  return `https://www.linkedin.com/search/results/people/?keywords=${q}`;
}
/** AmbitionBox company search link-out for stipend/salary reviews. */
export function stipendReviewsUrl(l: Listing): string {
  return `https://www.ambitionbox.com/search?query=${encodeURIComponent(l.company)}`;
}
export function copySummary(l: Listing, matchScore?: number): string {
  const bits = [
    `${l.title} at ${l.company}`,
    `${l.location}${l.workMode ? ` · ${l.workMode === 'remote' ? 'WFH' : l.workMode}` : ''}`,
    l.stipend ? `Stipend: ${l.stipend}` : 'Stipend: not listed',
    matchScore !== undefined ? `${matchScore}% match for me` : '',
    `Apply: ${l.url}`,
  ].filter(Boolean);
  return bits.join('\n');
}
export { shareText, whatsAppShareUrl };

// ---------- keyboard shortcuts ----------
export type KeyAction = 'next' | 'prev' | 'flip' | 'save' | 'apply' | null;
export function keyAction(key: string, typing: boolean): KeyAction {
  if (typing) return null;
  switch (key.toLowerCase()) {
    case 'j': return 'next';
    case 'k': return 'prev';
    case 'f': return 'flip';
    case 's': return 'save';
    case 'a': return 'apply';
    default: return null;
  }
}

// ---------- export / import JSON backup ----------
export interface Backup {
  app: 'internshipradar-india';
  version: 9;
  exportedAt: string;
  tracked: TrackedItem[];
  checklists: Record<string, boolean[]>;
  alerts: unknown[];
  savedSearches: unknown[];
  triage: TriageState;
  ui: UiSettings;
  profile: unknown;
  skillEntries: unknown[];
  followed: string[];
}
export function makeBackup(parts: Omit<Backup, 'app' | 'version' | 'exportedAt'>, now = new Date()): Backup {
  return { app: 'internshipradar-india', version: 9, exportedAt: now.toISOString(), ...parts };
}
export function parseBackup(json: string): Backup | null {
  try {
    const b = JSON.parse(json) as Partial<Backup>;
    if (b.app !== 'internshipradar-india' || !Array.isArray(b.tracked)) return null;
    return {
      app: 'internshipradar-india',
      version: 9,
      exportedAt: typeof b.exportedAt === 'string' ? b.exportedAt : '',
      tracked: b.tracked as TrackedItem[],
      checklists: (b.checklists && typeof b.checklists === 'object') ? b.checklists : {},
      alerts: Array.isArray(b.alerts) ? b.alerts : [],
      savedSearches: Array.isArray(b.savedSearches) ? b.savedSearches : [],
      triage: {
        hidden: Array.isArray(b.triage?.hidden) ? b.triage!.hidden : [],
        snoozedUntil: (b.triage?.snoozedUntil && typeof b.triage.snoozedUntil === 'object')
          ? b.triage.snoozedUntil : {},
      },
      ui: normalizeUi(b.ui),
      profile: b.profile ?? null,
      skillEntries: Array.isArray(b.skillEntries) ? b.skillEntries : [],
      followed: Array.isArray(b.followed) ? b.followed : [],
    };
  } catch { return null; }
}

/** Merge imported filters over defaults (old presets stay valid). */
export function mergeFilters(partial: Partial<Filters>): Filters {
  return { ...DEFAULT_FILTERS, ...partial };
}
