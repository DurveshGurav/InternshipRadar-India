import { describe, it, expect } from 'vitest';
import { Listing, STAGES } from '../lib/engine';
import {
  normalizeUi, toggleCardButton, flagsFor, urgencyLabel, inPanicMode,
  matchesQuickPill, triageHide, triageSnooze, triageRestore, triageStatus,
  triageCount, EMPTY_TRIAGE, coldDm, linkedInReferrerUrl, stipendReviewsUrl,
  copySummary, keyAction, makeBackup, parseBackup, isPaidVerified,
} from '../lib/v9';

const NOW = new Date('2026-12-22T12:00:00Z').getTime();
const base: Listing = {
  id: 'l1', title: 'SDE Intern', company: 'Acme', location: 'Bengaluru, India',
  india: true, remote: false, stipend: '₹25,000/month', source: 'Acme',
  url: 'https://example.com/apply', postedAt: '2026-12-22T09:00:00Z',
  deadline: '2026-12-23T02:00:00Z', tags: [], description: 'Build React apps',
  kind: 'intern', companyDirect: true, workMode: 'onsite',
};

describe('v9 customization', () => {
  it('normalizeUi validates theme/depth/buttons, caps pinned at 3', () => {
    expect(normalizeUi(null).theme).toBe('midnight');
    expect(normalizeUi({ theme: 'amoled', depth: 'flat' })).toMatchObject({ theme: 'amoled', depth: 'flat' });
    const u = normalizeUi({ cardButtons: ['apply', 'whatsapp', 'referrer', 'copy-summary', 'apply'] });
    expect(u.cardButtons).toEqual(['apply', 'whatsapp', 'referrer']);
    // @ts-expect-error invalid values fall back
    expect(normalizeUi({ theme: 'neon', depth: 'wild' }).theme).toBe('midnight');
  });
  it('toggleCardButton drops oldest beyond 3', () => {
    expect(toggleCardButton(['apply', 'whatsapp', 'referrer'], 'copy-summary'))
      .toEqual(['whatsapp', 'referrer', 'copy-summary']);
    expect(toggleCardButton(['apply'], 'apply')).toEqual([]);
  });
});

describe('v9 flip-card intel flags', () => {
  it('green: direct + fresh + paid; red: closing soon', () => {
    const f = flagsFor(base, NOW);
    expect(f.filter((x) => x.kind === 'green').length).toBeGreaterThanOrEqual(3);
    expect(f.some((x) => x.kind === 'red' && /Closing soon/.test(x.label))).toBe(true);
  });
  it('red: unpaid/performance-only and missing stipend', () => {
    const unpaid = { ...base, stipend: null, description: 'Unpaid internship, performance-based only' };
    expect(isPaidVerified(unpaid)).toBe(false);
    expect(flagsFor(unpaid, NOW).some((x) => /Unpaid/.test(x.label))).toBe(true);
    const noStipend = { ...base, stipend: null, deadline: null, postedAt: null };
    expect(flagsFor(noStipend, NOW).some((x) => /No stipend/.test(x.label))).toBe(true);
  });
});

describe('v9 urgency, panic, quick pills', () => {
  it('urgency labels: closes in hours, posted ago, rolling', () => {
    expect(urgencyLabel(base, NOW)).toBe('Closes in 14h');
    expect(urgencyLabel({ ...base, deadline: null }, NOW)).toBe('Posted 3h ago');
    expect(urgencyLabel({ ...base, deadline: null, postedAt: null }, NOW)).toBe('Rolling');
    expect(urgencyLabel({ ...base, deadline: '2026-12-20T00:00:00Z' }, NOW)).toBe('Deadline passed');
  });
  it('panic mode = saved or 70%+ match closing <72h', () => {
    expect(inPanicMode(base, 40, new Set(['l1']), NOW)).toBe(true);
    expect(inPanicMode(base, 85, new Set(), NOW)).toBe(true);
    expect(inPanicMode(base, 40, new Set(), NOW)).toBe(false);
    expect(inPanicMode({ ...base, deadline: '2027-01-15T00:00:00Z' }, 95, new Set(['l1']), NOW)).toBe(false);
  });
  it('quick pills: direct apply, paid only, remote', () => {
    expect(matchesQuickPill(base, 'direct-apply')).toBe(true);
    expect(matchesQuickPill({ ...base, companyDirect: false }, 'direct-apply')).toBe(false);
    expect(matchesQuickPill(base, 'paid')).toBe(true);
    expect(matchesQuickPill({ ...base, stipend: null }, 'paid')).toBe(false);
    expect(matchesQuickPill({ ...base, workMode: 'remote' }, 'remote')).toBe(true);
    expect(matchesQuickPill(base, 'remote')).toBe(false);
  });
});

describe('v9 inbox-zero triage', () => {
  it('hide / snooze 24h / restore / expiry', () => {
    let t = triageHide(EMPTY_TRIAGE, 'a');
    t = triageSnooze(t, 'b', NOW);
    expect(triageStatus(t, 'a', NOW)).toBe('hidden');
    expect(triageStatus(t, 'b', NOW)).toBe('snoozed');
    expect(triageStatus(t, 'b', NOW + 25 * 3600_000)).toBeNull();
    expect(triageCount(t, NOW)).toBe(2);
    t = triageRestore(t, 'a');
    expect(triageStatus(t, 'a', NOW)).toBeNull();
  });
});

describe('v9 cold DM + card button link-outs', () => {
  it('cold DM is tailored with company, role, matched skills, name', () => {
    const dm = coldDm(base, ['React', 'Git'], 'Durvesh', 'Degree (BTech/BSc/BCA)');
    expect(dm).toContain('Durvesh');
    expect(dm).toContain('SDE Intern');
    expect(dm).toContain('Acme');
    expect(dm).toContain('React, Git');
    expect(dm).toContain(base.url);
  });
  it('referrer/stipend are search link-outs, summary copies key facts', () => {
    expect(linkedInReferrerUrl(base)).toContain('linkedin.com/search/results/people');
    expect(linkedInReferrerUrl(base)).toContain('Acme');
    expect(stipendReviewsUrl(base)).toContain('ambitionbox.com/search');
    expect(copySummary(base, 88)).toContain('88% match');
  });
});

describe('v9 keyboard + backup + stages', () => {
  it('J/K/F/S/A map, ignored while typing', () => {
    expect(keyAction('j', false)).toBe('next');
    expect(keyAction('K', false)).toBe('prev');
    expect(keyAction('f', false)).toBe('flip');
    expect(keyAction('s', false)).toBe('save');
    expect(keyAction('a', false)).toBe('apply');
    expect(keyAction('j', true)).toBeNull();
    expect(keyAction('x', false)).toBeNull();
  });
  it('backup round-trips and rejects foreign JSON', () => {
    const b = makeBackup({
      tracked: [{ listingId: 'l1', stage: 'OA / Assignment', notes: '', addedAt: 'x', updatedAt: 'x' }],
      checklists: {}, alerts: [], savedSearches: [],
      triage: triageHide(EMPTY_TRIAGE, 'z'),
      ui: normalizeUi({ theme: 'emerald', depth: 'glass' }),
      profile: { name: 'Durvesh' }, skillEntries: [], followed: ['Acme'],
    });
    const parsed = parseBackup(JSON.stringify(b));
    expect(parsed?.tracked[0].stage).toBe('OA / Assignment');
    expect(parsed?.ui.theme).toBe('emerald');
    expect(parsed?.triage.hidden).toEqual(['z']);
    expect(parseBackup('{"app":"other"}')).toBeNull();
    expect(parseBackup('not json')).toBeNull();
  });
  it('pipeline includes OA / Assignment before Interview', () => {
    expect(STAGES).toEqual(['Saved', 'Applied', 'OA / Assignment', 'Interview', 'Offer', 'Rejected']);
  });
});
