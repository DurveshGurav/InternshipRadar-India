import { describe, it, expect } from 'vitest';
import mapSrc from '../components/IndiaMap.tsx?raw';
import { INDIA_STATES, stateInspector, withStateFilter, DEFAULT_FILTERS, Listing } from '../lib/engine';
import { INDIA_GEO, INDIA_VIEWBOX } from '../lib/indiaGeo';

const L = (p: Partial<Listing>): Listing => ({
  id: 'x', title: 'Intern', company: 'Acme', location: 'Bengaluru, India', india: true,
  remote: false, stipend: null, source: 'test', url: 'https://example.com/apply',
  postedAt: null, deadline: null, tags: [], description: '', kind: 'intern', ...p,
});

describe('v11 geographic India map geometry', () => {
  it('has a real border path for every one of the 36 states & UTs', () => {
    expect(Object.keys(INDIA_GEO)).toHaveLength(36);
    for (const st of INDIA_STATES) {
      const geo = INDIA_GEO[st];
      expect(geo, st).toBeTruthy();
      expect(geo.d.startsWith('M')).toBe(true);
      expect(geo.d).toContain('Z');
      expect(geo.d.length).toBeGreaterThan(40);
      expect(geo.iso).toMatch(/^IN-[A-Z]{2}$/);
    }
    expect(new Set(Object.values(INDIA_GEO).map((g) => g.iso)).size).toBe(36);
  });
  it('includes Ladakh, J&K and all small UTs with callout hit targets', () => {
    for (const st of ['Ladakh', 'Jammu & Kashmir', 'Puducherry', 'Chandigarh',
      'Dadra & Nagar Haveli and Daman & Diu', 'Lakshadweep',
      'Andaman & Nicobar Islands', 'Goa', 'Delhi', 'Sikkim'] as const) {
      expect(INDIA_GEO[st].d.length).toBeGreaterThan(40);
    }
    for (const st of ['Puducherry', 'Chandigarh', 'Dadra & Nagar Haveli and Daman & Diu',
      'Lakshadweep', 'Andaman & Nicobar Islands'] as const) {
      expect(INDIA_GEO[st].callout).toBeTruthy();
    }
  });
  it('labels sit inside the viewBox', () => {
    const [, , w, h] = INDIA_VIEWBOX.split(' ').map(Number);
    for (const st of INDIA_STATES) {
      const [x, y] = INDIA_GEO[st].label;
      expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(w);
      expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(h);
    }
  });
  it('map component uses border paths, no tile grid', () => {
    const src = mapSrc;
    expect(src).not.toContain('maptile');
    expect(src).not.toContain('TILES');
    expect(src).toContain('geostate-path');
    expect(src).toContain('aria-pressed');
    expect(src).toContain('non-scaling-stroke');
  });
});

describe('v11 selection -> inspector -> explore filtering', () => {
  const listings = [
    L({ id: '1', location: 'Pune, Maharashtra', company: 'Swiggy', companyDirect: true }),
    L({ id: '2', location: 'Mumbai, MH', company: 'CRED', kind: 'job', companyDirect: true }),
    L({ id: '3', location: 'Bengaluru, KA', company: 'Groww', companyDirect: true }),
  ];
  it('inspector counts follow the selected state', () => {
    const mh = stateInspector(listings, 'Maharashtra');
    expect(mh.total).toBe(2);
    expect(mh.internships).toBe(1);
    expect(mh.companyDirect).toBe(2);
    expect(mh.cities.map((c) => c.city)).toContain('Pune');
  });
  it('Explore filter = india + state + city all', () => {
    const f = withStateFilter({ ...DEFAULT_FILTERS, city: 'Pune' }, 'Maharashtra');
    expect(f.location).toBe('india');
    expect(f.state).toBe('Maharashtra');
    expect(f.city).toBe('all');
  });
});
