import { describe, it, expect } from 'vitest';
import {
  Listing, DEFAULT_FILTERS, isIndia, isIndiaLocation, stateOf, INDIA_STATES,
  STATE_CODES, withStateFilter, withCityFilter, stateCounts, stateInspector,
} from '../lib/engine';
import { dedupeBoards, COMPANY_BOARDS, SAMPLE_LISTINGS } from '../lib/sources';

const L = (p: Partial<Listing>): Listing => ({
  id: 'x', title: 'Intern', company: 'Acme', location: 'Bengaluru, India', india: true,
  remote: false, stipend: null, source: 'test', url: 'https://example.com/apply',
  postedAt: null, deadline: null, tags: [], description: '', kind: 'intern', ...p,
});

describe('v10 tightened India eligibility', () => {
  it('APAC/Asia alone no longer counts as India', () => {
    expect(isIndia('Remote · APAC')).toBe(false);
    expect(isIndia('Singapore, Asia')).toBe(false);
    expect(isIndia('Tokyo, APAC')).toBe(false);
    expect(isIndia('Remote, APAC/Brazil')).toBe(false);
  });
  it('explicit India / worldwide / anywhere still counts', () => {
    expect(isIndia('Remote · India')).toBe(true);
    expect(isIndia('Remote · Worldwide')).toBe(true);
    expect(isIndia('Anywhere')).toBe(true);
    expect(isIndia('Remote · APAC (India eligible)')).toBe(true);
  });
  it('Indian city/state/abbreviation counts; strict location excludes worldwide', () => {
    expect(isIndia('Mumbai, MH')).toBe(true);
    expect(isIndiaLocation('Mumbai, MH')).toBe(true);
    expect(isIndiaLocation('Remote · Worldwide')).toBe(false);
    expect(isIndiaLocation('Singapore')).toBe(false);
  });
});

describe('v10 state coverage + abbreviations', () => {
  it('all 36 states & UTs with codes', () => {
    expect(INDIA_STATES).toHaveLength(36);
    expect(new Set(INDIA_STATES).size).toBe(36);
    for (const st of INDIA_STATES) expect(STATE_CODES[st]).toBeTruthy();
    expect(INDIA_STATES).toContain('Ladakh');
    expect(INDIA_STATES).toContain('Andaman & Nicobar Islands');
    expect(INDIA_STATES).toContain('Lakshadweep');
    expect(INDIA_STATES).toContain('Dadra & Nagar Haveli and Daman & Diu');
  });
  it('resolves UT cities and names', () => {
    expect(stateOf('Leh, Ladakh')).toBe('Ladakh');
    expect(stateOf('Port Blair')).toBe('Andaman & Nicobar Islands');
    expect(stateOf('Andaman and Nicobar')).toBe('Andaman & Nicobar Islands');
    expect(stateOf('Kavaratti, Lakshadweep')).toBe('Lakshadweep');
    expect(stateOf('Silvassa')).toBe('Dadra & Nagar Haveli and Daman & Diu');
    expect(stateOf('Daman & Diu')).toBe('Dadra & Nagar Haveli and Daman & Diu');
  });
  it('abbreviations are word-boundary + case-sensitive', () => {
    expect(stateOf('Bengaluru, KA, India')).toBe('Karnataka');
    expect(stateOf('Mumbai, MH')).toBe('Maharashtra');
    expect(stateOf('Chennai, TN')).toBe('Tamil Nadu');
    expect(stateOf('Remote, APAC')).toBeNull(); // AP inside APAC must not match
    expect(stateOf('sign up today')).toBeNull(); // lowercase up is a word, not UP
    expect(stateOf('Lucknow, UP')).toBe('Uttar Pradesh');
  });
});

describe('v10 filter conflict prevention', () => {
  it('selecting state resets city and vice versa', () => {
    const f = { ...DEFAULT_FILTERS, city: 'Pune', state: 'all' };
    expect(withStateFilter(f, 'Maharashtra')).toMatchObject({ state: 'Maharashtra', city: 'all' });
    const g = { ...DEFAULT_FILTERS, state: 'Maharashtra', city: 'all' };
    expect(withCityFilter(g, 'Pune')).toMatchObject({ city: 'Pune', state: 'all' });
  });
});

describe('v10 ATS slug dedupe', () => {
  it('dedupes by platform:slug case-insensitively, keeps first', () => {
    const out = dedupeBoards([
      { platform: 'lever', slug: 'gainsight', name: 'Gainsight' },
      { platform: 'lever', slug: 'Gainsight', name: 'Gainsight dup' },
      { platform: 'greenhouse', slug: 'gainsight', name: 'Gainsight GH' },
      { platform: 'ashby', slug: 'lokal', name: 'Lokal' },
      { platform: 'ashby', slug: 'lokal', name: 'Lokal dup' },
    ]);
    expect(out.map((b) => b.name)).toEqual(['Gainsight', 'Gainsight GH', 'Lokal']);
  });
  it('shipped board list has no duplicate endpoints', () => {
    const keys = COMPANY_BOARDS.map((b) => `${b.platform}:${b.slug.toLowerCase()}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('v10 map inspector counts', () => {
  const rows = [
    L({ id: '1', location: 'Pune, Maharashtra', company: 'A', companyDirect: true }),
    L({ id: '2', location: 'Mumbai, MH', company: 'A', kind: 'job' }),
    L({ id: '3', location: 'Pune, India', company: 'B', kind: 'entry' }),
    L({ id: '4', location: 'Bengaluru, KA', company: 'C' }),
    L({ id: '5', location: 'Remote · India', company: 'D' }),
  ];
  it('stateCounts carries intern + direct counts', () => {
    const mh = stateCounts(rows).find((s) => s.state === 'Maharashtra')!;
    expect(mh).toMatchObject({ count: 3, internCount: 1, directCount: 1 });
  });
  it('inspector KPIs, city pills and top companies are real', () => {
    const intel = stateInspector(rows, 'Maharashtra');
    expect(intel.total).toBe(3);
    expect(intel.internships).toBe(1);
    expect(intel.companyDirect).toBe(1);
    expect(intel.cities).toContainEqual({ city: 'Pune', count: 2 });
    expect(intel.cities).toContainEqual({ city: 'Mumbai', count: 1 });
    expect(intel.topCompanies[0]).toEqual({ company: 'A', count: 2 });
    expect(stateInspector(rows, 'Ladakh').total).toBe(0);
  });
  it('sample listings are all flagged sample', () => {
    expect(SAMPLE_LISTINGS.every((l) => l.sample === true)).toBe(true);
    expect(SAMPLE_LISTINGS.every((l) => l.india)).toBe(true);
  });
});
