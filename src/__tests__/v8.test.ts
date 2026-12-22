import { describe, it, expect } from 'vitest';
import {
  fuzzyScore, editDistance, stateOf, stateCounts, applyFilters, DEFAULT_FILTERS,
  upsertTracked, STAGES, Listing,
} from '../lib/engine';
import { parseHash, hashFor, PAGES } from '../lib/routing';
import { t, hasBothLanguages, ALL_KEYS } from '../lib/i18n';
import { supabaseConfig, syncProfileToCloud } from '../lib/supabase';

const mk = (id: string, title: string, location: string): Listing => ({
  id, title, company: 'Acme', location, india: true, remote: false,
  stipend: null, source: 'test', url: 'https://example.com', postedAt: null,
  deadline: null, tags: [], description: '', kind: 'intern',
});

describe('fuzzy search', () => {
  it('edit distance basics', () => {
    expect(editDistance('marketing', 'marketing')).toBe(0);
    expect(editDistance('markting', 'marketing')).toBe(1);
    expect(editDistance('', 'abc')).toBe(3);
  });
  it('exact and typo queries match, unrelated do not', () => {
    expect(fuzzyScore('marketing', 'Marketing Intern Bengaluru')).toBeGreaterThan(0);
    expect(fuzzyScore('markting', 'Marketing Intern')).toBeGreaterThan(0);
    expect(fuzzyScore('banglore', 'Bengaluru, India')).toBeGreaterThan(0); // city alias
    expect(fuzzyScore('bengaluru', 'Bengaluru, India')).toBeGreaterThan(0);
    expect(fuzzyScore('zzzzqq', 'Marketing Intern')).toBe(0);
  });
  it('multi-token: every token must match', () => {
    expect(fuzzyScore('data analyst', 'Data Analyst Intern')).toBeGreaterThan(0);
    expect(fuzzyScore('data zzzzqq', 'Data Analyst Intern')).toBe(0);
  });
  it('applyFilters finds typo query', () => {
    const data = [mk('a', 'Marketing Intern', 'Mumbai'), mk('b', 'Sales Intern', 'Pune')];
    const out = applyFilters(data, { ...DEFAULT_FILTERS, query: 'markting' }, []);
    expect(out.map((l) => l.id)).toEqual(['a']);
  });
});

describe('state mapping', () => {
  it('city -> state', () => {
    expect(stateOf('Bengaluru, Karnataka')).toBe('Karnataka');
    expect(stateOf('Gurugram')).toBe('Haryana');
    expect(stateOf('Noida, UP')).toBe('Uttar Pradesh');
    expect(stateOf('Remote - India')).toBeNull();
    expect(stateOf('San Francisco')).toBeNull();
  });
  it('stateCounts aggregates real listings', () => {
    const rows = stateCounts([mk('a', 'X', 'Pune'), mk('b', 'Y', 'Mumbai'), mk('c', 'Z', 'Chennai')]);
    expect(rows[0]).toEqual({ state: 'Maharashtra', count: 2, internCount: 2, directCount: 0 });
    expect(rows).toHaveLength(2);
  });
  it('state filter in applyFilters', () => {
    const data = [mk('a', 'X', 'Pune'), mk('b', 'Y', 'Chennai')];
    const out = applyFilters(data, { ...DEFAULT_FILTERS, state: 'Tamil Nadu' }, []);
    expect(out.map((l) => l.id)).toEqual(['b']);
  });
});

describe('hash routing', () => {
  it('parses pages, params, legacy and junk', () => {
    expect(parseHash('')).toEqual({ page: 'home', param: null });
    expect(parseHash('#find')).toEqual({ page: 'find', param: null });
    expect(parseHash('#dashboard')).toEqual({ page: 'dashboard', param: null });
    expect(parseHash('#companies/Swiggy')).toEqual({ page: 'companies', param: 'Swiggy' });
    expect(parseHash('#companies/Pocket%20FM')).toEqual({ page: 'companies', param: 'Pocket FM' });
    expect(parseHash('#nonsense')).toEqual({ page: 'home', param: null });
  });
  it('hashFor round-trips every page', () => {
    for (const p of PAGES) expect(parseHash(hashFor(p)).page).toBe(p);
    expect(parseHash(hashFor('companies', 'Pocket FM')).param).toBe('Pocket FM');
  });
});

describe('i18n', () => {
  it('every key has EN + HI', () => {
    expect(hasBothLanguages()).toBe(true);
    expect(ALL_KEYS.length).toBeGreaterThan(20);
    expect(t('en', 'find')).not.toBe(t('hi', 'find'));
    expect(t('hi', 'home')).toBe('होम');
  });
});

describe('supabase scaffold (honest no-op)', () => {
  it('null without keys, config with https keys', () => {
    expect(supabaseConfig({})).toBeNull();
    expect(supabaseConfig({ VITE_SUPABASE_URL: 'http://x.co', VITE_SUPABASE_ANON_KEY: 'k' })).toBeNull();
    expect(supabaseConfig({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'k' }))
      .toEqual({ url: 'https://x.supabase.co', anonKey: 'k' });
  });
  it('sync resolves false in local mode', async () => {
    await expect(syncProfileToCloud('{}')).resolves.toBe(false);
  });
});

describe('offer stage', () => {
  it('STAGES includes Offer before Rejected', () => {
    expect(STAGES).toEqual(['Saved', 'Applied', 'OA / Assignment', 'Interview', 'Offer', 'Rejected']);
  });
  it('moving to Offer stamps offerAt', () => {
    const items = upsertTracked([], 'a', 'Saved', new Date('2026-12-01T00:00:00Z'));
    const next = upsertTracked(items, 'a', 'Offer', new Date('2026-12-20T00:00:00Z'));
    expect(next[0].stage).toBe('Offer');
    expect(next[0].offerAt).toBe('2026-12-20T00:00:00.000Z');
  });
});
