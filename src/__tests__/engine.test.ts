import { describe, it, expect } from 'vitest';
import {
  Listing, extractSkills, matchScore, applyFilters, DEFAULT_FILTERS,
  classifyKind, isIndia, isIndiaLocation, cityOf, daysUntil, computeStats, alertMatches,
  upsertTracked, removeTracked, setNotes, stripHtml, parseStipendMonthlyInr,
  isNewToday, closingSoon, sourceCounts, companyCounts, cityCounts,
  dedupeListings, shareText, whatsAppShareUrl, trackedToCsv, isCacheFresh,
  inferEducation, eligibleFor, workModeOf, durationMonthsOf, isFresherFriendly,
  enrichListing, deadlineUrgency, diffNewListings, newSinceLastVisit,
  shouldAutoRefresh, AUTO_REFRESH_MS, makeSavedSearch, toggleChecklist,
  checklistProgress, compareListings, skillGapRoadmap, CHECKLIST_ITEMS,
} from '../lib/engine';
import {
  SAMPLE_LISTINGS, COMPANY_BOARDS, mapGreenhouseJob, mapLeverJob,
  mapAshbyJob, mapSmartRecruitersJob, mapWorkableJob, mapHimalayasJob, GOV_PORTALS,
} from '../lib/sources';

const L = (p: Partial<Listing>): Listing => ({
  id: 'x', title: 'React Intern', company: 'Acme', location: 'Remote · India',
  india: true, remote: true, stipend: '₹20,000/month', source: 'Test',
  url: 'https://example.com', postedAt: new Date().toISOString(), deadline: null,
  tags: [], description: 'React JavaScript CSS Git', kind: 'intern', ...p,
});

describe('extractSkills', () => {
  it('finds canonical skills from resume text', () => {
    expect(extractSkills('Built React apps with TypeScript, Node.js and MongoDB'))
      .toEqual(expect.arrayContaining(['React', 'TypeScript', 'Node.js', 'MongoDB']));
  });
  it('does not match java inside javascript', () => {
    expect(extractSkills('javascript only')).toContain('JavaScript');
    expect(extractSkills('javascript only')).not.toContain('Java');
  });
  it('returns empty for empty text', () => expect(extractSkills('')).toEqual([]));
});

describe('matchScore', () => {
  it('scores 100 when user has every listing skill', () => {
    const m = matchScore(L({}), ['React', 'JavaScript', 'CSS', 'Git']);
    expect(m.score).toBe(100); expect(m.missing).toEqual([]);
  });
  it('scores partial and reports missing skills', () => {
    const m = matchScore(L({}), ['React']);
    expect(m.score).toBeGreaterThan(0); expect(m.score).toBeLessThan(100);
    expect(m.missing).toContain('CSS');
  });
  it('neutral 50 when listing names no known skills', () => {
    expect(matchScore(L({ title: 'Helper', description: 'general work', tags: [] }), ['React']).score).toBe(50);
  });
});

describe('filters', () => {
  const data = [
    L({ id: 'a', title: 'React Intern', india: true, remote: true }),
    L({ id: 'b', title: 'Python Intern', india: false, remote: true, stipend: null, description: 'Python SQL' }),
    L({ id: 'c', title: 'Senior Java Dev', kind: 'job', india: true, remote: false, description: 'Java SQL' }),
  ];
  it('india only', () => {
    const out = applyFilters(data, { ...DEFAULT_FILTERS, location: 'india' }, ['React']);
    expect(out.map((l) => l.id).sort()).toEqual(['a', 'c']);
  });
  it('intern only + paid only', () => {
    const out = applyFilters(data, { ...DEFAULT_FILTERS, kind: 'intern', paidOnly: true }, ['React']);
    expect(out.map((l) => l.id)).toEqual(['a']);
  });
  it('search query matches company/title', () => {
    expect(applyFilters(data, { ...DEFAULT_FILTERS, location: 'all', query: 'python' }, []).map((l) => l.id)).toEqual(['b']);
  });
  it('sorts by match descending', () => {
    const out = applyFilters(data, DEFAULT_FILTERS, ['React', 'JavaScript', 'CSS', 'Git']);
    expect(out[0].id).toBe('a');
  });
});

describe('classification helpers', () => {
  it('classifyKind', () => {
    expect(classifyKind('Software Intern')).toBe('intern');
    expect(classifyKind('Junior Developer')).toBe('entry');
    expect(classifyKind('Senior Architect')).toBe('job');
  });
  it('isIndia', () => {
    expect(isIndia('Bengaluru, India')).toBe(true);
    expect(isIndia('Worldwide')).toBe(true);
    expect(isIndia('USA only')).toBe(false);
  });
  it('daysUntil', () => {
    const now = Date.now();
    expect(daysUntil(new Date(now + 3 * 86400000).toISOString(), now)).toBe(3);
    expect(daysUntil(null)).toBeNull();
  });
  it('stripHtml', () => expect(stripHtml('<p>Hello &amp; <b>world</b></p>')).toBe('Hello & world'));
});

describe('stats + alerts', () => {
  it('computeStats counts real numbers', () => {
    const s = computeStats(SAMPLE_LISTINGS, ['React', 'Python']);
    expect(s.total).toBe(SAMPLE_LISTINGS.length);
    expect(s.india).toBeGreaterThan(0);
    expect(s.avgMatch).toBeGreaterThanOrEqual(0);
  });
  it('alertMatches respects keyword + min match', () => {
    const hits = alertMatches(
      { id: '1', keyword: 'react', location: 'all', minMatch: 0 }, SAMPLE_LISTINGS, ['React']);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((l) => /react/i.test(`${l.title} ${l.tags.join(' ')}`))).toBe(true);
  });
});

describe('tracker', () => {
  it('save -> applied -> notes -> remove', () => {
    let items = upsertTracked([], 'a', 'Saved');
    expect(items).toHaveLength(1);
    items = upsertTracked(items, 'a', 'Applied');
    expect(items).toHaveLength(1); expect(items[0].stage).toBe('Applied');
    items = setNotes(items, 'a', 'Referred by senior');
    expect(items[0].notes).toBe('Referred by senior');
    items = removeTracked(items, 'a');
    expect(items).toHaveLength(0);
  });
});

describe('v2 location helpers', () => {
  it('isIndiaLocation is strict (no worldwide)', () => {
    expect(isIndiaLocation('Bengaluru, India')).toBe(true);
    expect(isIndiaLocation('Gurugram')).toBe(true);
    expect(isIndiaLocation('Worldwide')).toBe(false);
    expect(isIndiaLocation('San Francisco, CA')).toBe(false);
  });
  it('cityOf buckets', () => {
    expect(cityOf('Bangalore, Karnataka')).toBe('Bengaluru');
    expect(cityOf('Gurgaon, Haryana')).toBe('Delhi NCR');
    expect(cityOf('Remote · India', true)).toBe('Remote');
    expect(cityOf('Kochi, India')).toBe('Other');
  });
  it('classifyKind reads employment type', () => {
    expect(classifyKind('SDE', 'Internship')).toBe('intern');
    expect(classifyKind('Analyst', 'Entry Level')).toBe('entry');
  });
});

describe('v2 stipend parsing (sort only)', () => {
  it('parses rupee monthly', () => expect(parseStipendMonthlyInr('₹25,000/month')).toBe(25000));
  it('parses dollar range yearly to monthly INR approx', () => {
    const v = parseStipendMonthlyInr('$60000–$80000 / year')!;
    expect(v).toBeGreaterThan(400000); expect(v).toBeLessThan(600000);
  });
  it('parses LPA', () => expect(parseStipendMonthlyInr('₹6 LPA')).toBe(50000));
  it('null when no number', () => {
    expect(parseStipendMonthlyInr(null)).toBeNull();
    expect(parseStipendMonthlyInr('Competitive')).toBeNull();
  });
});

describe('v2 filters: company, city, direct, sorts', () => {
  const data = [
    L({ id: 'a', company: 'Swiggy', location: 'Bengaluru, India', city: 'Bengaluru', companyDirect: true, stipend: '₹30,000/month', salaryMonthlyInr: 30000, deadline: new Date(Date.now() + 2 * 86400000).toISOString() }),
    L({ id: 'b', company: 'Acme', location: 'Pune, India', city: 'Pune', stipend: '₹10,000/month', salaryMonthlyInr: 10000, deadline: new Date(Date.now() + 20 * 86400000).toISOString() }),
    L({ id: 'c', company: 'Swiggy', location: 'Mumbai, India', city: 'Mumbai', companyDirect: true, stipend: null, salaryMonthlyInr: null, deadline: null }),
  ];
  it('company filter', () => {
    expect(applyFilters(data, { ...DEFAULT_FILTERS, company: 'Swiggy' }, []).map((l) => l.id).sort()).toEqual(['a', 'c']);
  });
  it('city filter', () => {
    expect(applyFilters(data, { ...DEFAULT_FILTERS, city: 'Pune' }, []).map((l) => l.id)).toEqual(['b']);
  });
  it('direct only', () => {
    expect(applyFilters(data, { ...DEFAULT_FILTERS, directOnly: true }, []).map((l) => l.id).sort()).toEqual(['a', 'c']);
  });
  it('sort by stipend desc, unknown last', () => {
    expect(applyFilters(data, { ...DEFAULT_FILTERS, sort: 'stipend' }, []).map((l) => l.id)).toEqual(['a', 'b', 'c']);
  });
  it('sort by deadline soonest, none last', () => {
    expect(applyFilters(data, { ...DEFAULT_FILTERS, sort: 'deadline' }, []).map((l) => l.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('v2 freshness, closing, counts', () => {
  const now = Date.now();
  it('isNewToday within 24h only', () => {
    expect(isNewToday(new Date(now - 3600000).toISOString(), now)).toBe(true);
    expect(isNewToday(new Date(now - 3 * 86400000).toISOString(), now)).toBe(false);
    expect(isNewToday(null, now)).toBe(false);
  });
  it('closingSoon excludes past and far deadlines, sorted', () => {
    const data = [
      L({ id: 'far', deadline: new Date(now + 30 * 86400000).toISOString() }),
      L({ id: 'soon', deadline: new Date(now + 2 * 86400000).toISOString() }),
      L({ id: 'past', deadline: new Date(now - 86400000).toISOString() }),
      L({ id: 'none', deadline: null }),
    ];
    expect(closingSoon(data, 7, now).map((l) => l.id)).toEqual(['soon']);
  });
  it('source/company/city counts are real', () => {
    const data = [
      L({ id: '1', source: 'Swiggy', company: 'Swiggy', companyDirect: true, city: 'Bengaluru' }),
      L({ id: '2', source: 'Swiggy', company: 'Swiggy', companyDirect: true, city: 'Mumbai' }),
      L({ id: '3', source: 'Remotive', company: 'Acme', city: 'Remote' }),
    ];
    expect(sourceCounts(data)[0]).toEqual({ source: 'Swiggy', count: 2, direct: true });
    expect(companyCounts(data)[0].company).toBe('Swiggy');
    expect(cityCounts(data)).toContainEqual({ city: 'Bengaluru', count: 1 });
  });
  it('computeStats includes direct + new today', () => {
    const s = computeStats([L({ companyDirect: true, postedAt: new Date(now).toISOString() })], [], now);
    expect(s.companyDirect).toBe(1); expect(s.newToday).toBe(1);
  });
});

describe('v2 dedupe, share, csv, cache', () => {
  it('dedupe prefers company-direct posting', () => {
    const out = dedupeListings([
      L({ id: 'board', source: 'Remotive', city: 'Bengaluru' }),
      L({ id: 'direct', source: 'Acme', companyDirect: true, city: 'Bengaluru' }),
    ]);
    expect(out.map((l) => l.id)).toEqual(['direct']);
  });
  it('share text + whatsapp url contain apply link', () => {
    const l = L({ url: 'https://example.com/apply' });
    expect(shareText(l)).toContain('https://example.com/apply');
    expect(whatsAppShareUrl(l)).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(whatsAppShareUrl(l))).toContain('React Intern');
  });
  it('csv escapes quotes and includes stage', () => {
    const l = L({ id: 'a', title: 'Intern "React"' });
    const csv = trackedToCsv(
      [{ listingId: 'a', stage: 'Applied', notes: 'HR said "yes"', addedAt: '2026-12-22T00:00:00Z', updatedAt: '' }],
      new Map([['a', l]]));
    expect(csv).toContain('"Intern ""React"""');
    expect(csv).toContain('"Applied"');
  });
  it('cache fresh within 1h only', () => {
    const now = Date.now();
    expect(isCacheFresh(now - 30 * 60000, now)).toBe(true);
    expect(isCacheFresh(now - 2 * 3600000, now)).toBe(false);
    expect(isCacheFresh(null, now)).toBe(false);
  });
});

describe('v2 company board mappers', () => {
  const board = (platform: any, slug: string, name: string) => ({ platform, slug, name });
  it('greenhouse: india, deadline, direct', () => {
    const l = mapGreenhouseJob({
      id: 1, title: 'SDE Intern', company_name: 'Groww',
      location: { name: 'Bengaluru, India' }, absolute_url: 'https://example.com/gh',
      first_published: '2026-12-22T00:00:00Z', application_deadline: '2026-12-29',
      departments: [{ name: 'Engineering' }], content: '&lt;p&gt;React &amp; Python&lt;/p&gt;',
    }, board('greenhouse', 'groww', 'Groww'));
    expect(l.india).toBe(true); expect(l.kind).toBe('intern');
    expect(l.companyDirect).toBe(true); expect(l.city).toBe('Bengaluru');
    expect(l.deadline).toBe('2026-12-29');
    expect(l.description).toContain('React & Python');
  });
  it('lever: remote india + salary range', () => {
    const l = mapLeverJob({
      id: 'x', text: 'Product Intern', categories: { location: 'Bangalore, Karnataka', commitment: 'Internship', team: 'Product' },
      workplaceType: 'remote', country: 'IN', hostedUrl: 'https://example.com/lever',
      createdAt: Date.now(), descriptionPlain: 'Figma and SQL',
      salaryRange: { min: 20000, max: 30000, currency: 'INR', interval: 'per-month' },
    }, board('lever', 'zeta', 'Zeta'));
    expect(l.india).toBe(true); expect(l.remote).toBe(true); expect(l.kind).toBe('intern');
    expect(l.stipend).toContain('20000');
  });
  it('ashby: employment type intern', () => {
    const l = mapAshbyJob({
      id: 'y', title: 'AI Intern', location: 'Bengaluru', isRemote: false,
      employmentType: 'Intern', department: 'Engineering', jobUrl: 'https://example.com/ashby',
      publishedAt: '2026-12-22T00:00:00Z', descriptionPlain: 'Python machine learning',
      compensation: {},
    }, board('ashby', 'sarvam', 'Sarvam AI'));
    expect(l.kind).toBe('intern'); expect(l.companyDirect).toBe(true); expect(l.stipend).toBeNull();
  });
  it('smartrecruiters: apply url pattern + entry level', () => {
    const l = mapSmartRecruitersJob({
      id: '123', name: 'Associate Analyst',
      location: { city: 'Bengaluru', country: 'in', fullLocation: 'Bengaluru, KA, India', remote: false, hybrid: true },
      releasedDate: '2026-12-22T00:00:00Z',
      function: { label: 'Analytics' }, typeOfEmployment: { label: 'Full-time' },
      experienceLevel: { label: 'Entry Level' },
    }, board('smartrecruiters', 'Swiggy', 'Swiggy'));
    expect(l.url).toBe('https://jobs.smartrecruiters.com/Swiggy/123-associate-analyst');
    expect(l.india).toBe(true); expect(l.kind).toBe('entry');
  });
  it('board registry has 20 verified boards across 4 platforms', () => {
    expect(COMPANY_BOARDS).toHaveLength(75);
    expect(new Set(COMPANY_BOARDS.map((b) => b.platform)).size).toBe(5);
  });
});

describe('v3 India student layer', () => {
  it('defaults to India-only filter', () => {
    expect(DEFAULT_FILTERS.location).toBe('india');
  });
  it('infers education levels from posting text', () => {
    expect(inferEducation(L({ description: 'Open to BTech/BE and BCA students' }))).toContain('degree');
    expect(inferEducation(L({ description: 'Diploma / polytechnic candidates' }))).toContain('diploma');
    expect(inferEducation(L({ description: '12th pass, HSC certificate' }))).toContain('12th');
    expect(inferEducation(L({ description: 'MBA / MTech preferred' }))).toContain('pg');
    expect(inferEducation(L({ description: 'general help' }))).toEqual(['any']);
    expect(inferEducation(L({ kind: 'job', description: 'general work' }))).toEqual([]);
  });
  it('eligibility respects hierarchy', () => {
    const deg = L({ education: ['degree'] });
    expect(eligibleFor('degree', deg)).toBe(true);
    expect(eligibleFor('pg', deg)).toBe(true);
    expect(eligibleFor('diploma', deg)).toBe(false);
    expect(eligibleFor('12th', L({ education: ['any'] }))).toBe(true);
    expect(eligibleFor('degree', L({ kind: 'job', education: [] }))).toBe(false);
  });
  it('work mode, duration, fresher inference', () => {
    expect(workModeOf(L({ location: 'Hybrid · Pune', remote: false }))).toBe('hybrid');
    expect(workModeOf(L({ location: 'Remote · India', remote: true }))).toBe('remote');
    expect(workModeOf(L({ location: 'Mumbai, India', remote: false, description: 'office' }))).toBe('onsite');
    expect(durationMonthsOf('Duration: 6 months')).toBe(6);
    expect(durationMonthsOf('3-6 months internship')).toBe(6);
    expect(durationMonthsOf('1 year programme')).toBe(12);
    expect(durationMonthsOf('8 weeks')).toBeCloseTo(1.8, 1);
    expect(durationMonthsOf('no duration here')).toBeNull();
    expect(isFresherFriendly(L({}))).toBe(true);
    expect(isFresherFriendly(L({ kind: 'job', title: 'Senior Lead', description: '7+ years' }))).toBe(false);
  });
  it('enrichListing fills derived fields', () => {
    const e = enrichListing(L({ description: 'BTech students, 3 months, work from home' }));
    expect(e.education).toContain('degree');
    expect(e.durationMonths).toBe(3);
    expect(e.fresherFriendly).toBe(true);
  });
  it('new v3 filters: education, workMode, stipend, fresher, duration', () => {
    const data = [
      enrichListing(L({ id: 'a', description: 'Diploma students, 2 months', salaryMonthlyInr: 10000 })),
      enrichListing(L({ id: 'b', description: 'BTech only, 6 months', salaryMonthlyInr: 30000 })),
      enrichListing(L({ id: 'c', kind: 'job', title: 'Senior Dev', description: '7+ years', salaryMonthlyInr: 90000 })),
    ];
    const ids = (f: Partial<typeof DEFAULT_FILTERS>) =>
      applyFilters(data, { ...DEFAULT_FILTERS, ...f }, []).map((l) => l.id);
    expect(ids({ education: 'diploma' })).toEqual(['a']);
    expect(ids({ education: 'degree' }).sort()).toEqual(['a', 'b']);
    expect(ids({ minStipend: 20000 }).sort()).toEqual(['b', 'c']);
    expect(ids({ fresherOnly: true }).sort()).toEqual(['a', 'b']);
    expect(ids({ maxDuration: 3 })).toEqual(['a']);
    expect(ids({ workMode: 'remote' }).sort()).toEqual(['a', 'b', 'c']);
  });
  it('India listings rank first even with lower match', () => {
    const data = [
      L({ id: 'foreign', india: false, description: 'React JavaScript CSS Git' }),
      L({ id: 'india', india: true, title: 'Helper Intern', description: 'general' }),
    ];
    const out = applyFilters(data, { ...DEFAULT_FILTERS, location: 'all' }, ['React', 'JavaScript', 'CSS', 'Git']);
    expect(out[0].id).toBe('india');
  });
  it('deadline urgency buckets', () => {
    const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString();
    expect(deadlineUrgency(null)).toBeNull();
    expect(deadlineUrgency(inDays(-1))).toBe('overdue');
    expect(deadlineUrgency(inDays(2))).toBe('urgent');
    expect(deadlineUrgency(inDays(5))).toBe('soon');
    expect(deadlineUrgency(inDays(20))).toBe('ok');
  });
  it('auto-update helpers', () => {
    const data = [L({ id: 'a' }), L({ id: 'b' })];
    expect(diffNewListings(['a'], data).map((l) => l.id)).toEqual(['b']);
    expect(newSinceLastVisit(data, Date.now() - 3600000)).toHaveLength(2);
    expect(newSinceLastVisit(data, null)).toEqual([]);
    expect(shouldAutoRefresh(null)).toBe(true);
    expect(shouldAutoRefresh(Date.now())).toBe(false);
    expect(shouldAutoRefresh(Date.now() - AUTO_REFRESH_MS - 1)).toBe(true);
  });
  it('saved search, checklist, compare, skill gaps', () => {
    const s = makeSavedSearch({ ...DEFAULT_FILTERS, query: 'react', education: 'diploma' });
    expect(s.name).toContain('react'); expect(s.name).toContain('Diploma');
    let done = toggleChecklist([], 0);
    expect(checklistProgress(done)).toBe(Math.round(100 / CHECKLIST_ITEMS.length));
    done = toggleChecklist(done, 0);
    expect(checklistProgress(done)).toBe(0);
    const rows = compareListings([L({ id: 'a' }), L({ id: 'b', company: 'Beta' })], ['React']);
    expect(rows.find((r) => r.label === 'Company')?.values).toEqual(['Acme', 'Beta']);
    const gaps = skillGapRoadmap([L({ description: 'React Python SQL' }), L({ description: 'Python Docker' })], ['React']);
    expect(gaps[0]).toMatchObject({ skill: 'Python', count: 2 });
  });
});

import {
  DEPARTMENTS, inferDepartment, departmentOf, departmentCounts,
} from '../lib/engine';

describe('v4 departments as main categories', () => {
  it('taxonomy: 16 student departments + Other, each with icon', () => {
    expect(DEPARTMENTS).toHaveLength(17);
    expect(DEPARTMENTS.every((d) => d.icon && d.label && d.blurb)).toBe(true);
    const labels = DEPARTMENTS.map((d) => d.label);
    for (const expected of ['IT & Software', 'Data & Analytics', 'Design & Creative',
      'Marketing', 'Sales & Business Development', 'HR & Admin', 'Finance & Accounts',
      'Operations & Supply Chain', 'Customer Support', 'Core Engineering', 'Healthcare',
      'Education & Training', 'Content & Media', 'Legal', 'Hospitality & Retail']) {
      expect(labels).toContain(expected);
    }
  });
  it('infers department from title, not coding language', () => {
    expect(inferDepartment(L({ title: 'Digital Marketing Intern', tags: [], description: 'SEO campaigns' }))).toBe('marketing');
    expect(inferDepartment(L({ title: 'Business Development Intern', tags: [], description: 'client calls' }))).toBe('sales-business');
    expect(inferDepartment(L({ title: 'HR Intern', tags: [], description: 'recruitment screening' }))).toBe('hr-admin');
    expect(inferDepartment(L({ title: 'Accounts Intern', tags: [], description: 'ledger entries' }))).toBe('finance-accounts');
    expect(inferDepartment(L({ title: 'Data Analyst Intern', tags: [], description: 'SQL dashboards' }))).toBe('data-analytics');
    expect(inferDepartment(L({ title: 'UI/UX Design Intern', tags: [], description: 'Figma flows' }))).toBe('design-creative');
    expect(inferDepartment(L({ title: 'Customer Support Intern', tags: [], description: 'chat support' }))).toBe('customer-support');
    expect(inferDepartment(L({ title: 'Mechanical Engineering Intern', tags: [], description: 'plant maintenance' }))).toBe('core-engineering');
    expect(inferDepartment(L({ title: 'Content Writer Intern', tags: [], description: 'blogs' }))).toBe('content-media');
    expect(inferDepartment(L({ title: 'Legal Intern', tags: [], description: 'contracts' }))).toBe('legal');
    expect(inferDepartment(L({ title: 'Office Helper', tags: [], description: '' }))).toBe('hr-admin');
    expect(inferDepartment(L({ title: 'General Worker', tags: [], description: 'general work' }))).toBe('other');
  });
  it('published function/team tags outweigh description noise', () => {
    const l = L({ title: 'Associate', tags: ['Analytics'], description: 'marketing sales hr finance' });
    expect(inferDepartment(l)).toBe('data-analytics');
    expect(departmentOf(enrichListing(l))).toBe('data-analytics');
  });
  it('sales engineer lands in Sales, software engineer in IT', () => {
    expect(inferDepartment(L({ title: 'Sales Engineer', tags: [], description: '' }))).toBe('sales-business');
    expect(inferDepartment(L({ title: 'Software Engineer', tags: [], description: '' }))).toBe('it-software');
  });
  it('department filter in applyFilters', () => {
    const data = [
      enrichListing(L({ id: 'm', title: 'Marketing Intern', description: 'SEO' })),
      enrichListing(L({ id: 's', title: 'Sales Intern', description: 'field sales' })),
      enrichListing(L({ id: 'i', title: 'React Intern', description: 'React JavaScript' })),
    ];
    expect(applyFilters(data, { ...DEFAULT_FILTERS, department: 'marketing' }, []).map((l) => l.id)).toEqual(['m']);
    expect(applyFilters(data, { ...DEFAULT_FILTERS, department: 'all' }, [])).toHaveLength(3);
    // search finds department label too
    expect(applyFilters(data, { ...DEFAULT_FILTERS, query: 'sales & business' }, []).map((l) => l.id)).toEqual(['s']);
  });
  it('department-weighted match: dept 40 + skills 35 + education 15 + location 10', () => {
    const marketing = enrichListing(L({
      title: 'Digital Marketing Intern', description: 'SEO social media marketing',
      education: ['degree'],
    }));
    const inDept = matchScore(marketing, ['Marketing'], { departments: ['marketing'], level: 'degree' });
    expect(inDept.departmentFit).toBe(true);
    expect(inDept.breakdown.department).toBe(40);
    expect(inDept.breakdown.education).toBe(15);
    expect(inDept.score).toBeGreaterThanOrEqual(85);
    const outDept = matchScore(marketing, ['Marketing'], { departments: ['it-software'], level: 'degree' });
    expect(outDept.departmentFit).toBe(false);
    expect(outDept.breakdown.department).toBe(0);
    expect(inDept.score - outDept.score).toBe(40);
    // no department profile -> legacy skill-only behaviour preserved
    expect(matchScore(L({}), ['React', 'JavaScript', 'CSS', 'Git']).score).toBe(100);
  });
  it('department counts are real and India-first sorted', () => {
    const data = [
      enrichListing(L({ id: '1', title: 'Marketing Intern', india: true })),
      enrichListing(L({ id: '2', title: 'Marketing Executive', kind: 'job', india: false })),
      enrichListing(L({ id: '3', title: 'Sales Intern', india: true })),
    ];
    const counts = departmentCounts(data);
    const marketing = counts.find((d) => d.id === 'marketing')!;
    expect(marketing).toMatchObject({ count: 2, indiaCount: 1, internCount: 1 });
    expect(counts[0].indiaCount).toBeGreaterThanOrEqual(counts[counts.length - 1].indiaCount);
    const stats = computeStats(data, []);
    expect(stats.departments.find((d) => d.id === 'sales-business')?.count).toBe(1);
  });
  it('sample data spans many departments (not only coding)', () => {
    const depts = new Set(SAMPLE_LISTINGS.map((l) => departmentOf(l)));
    expect(depts.size).toBeGreaterThanOrEqual(8);
    for (const d of ['marketing', 'sales-business', 'hr-admin', 'finance-accounts',
      'customer-support', 'operations-supply', 'content-media', 'data-analytics'] as const) {
      expect(depts.has(d)).toBe(true);
    }
  });
  it('compare + saved search include department', () => {
    const rows = compareListings(
      [enrichListing(L({ id: 'a', title: 'Marketing Intern' })),
       enrichListing(L({ id: 'b', title: 'Sales Intern' }))], []);
    expect(rows.find((r) => r.label === 'Department (inferred)')?.values)
      .toEqual(['Marketing', 'Sales & Business Development']);
    const s = makeSavedSearch({ ...DEFAULT_FILTERS, department: 'hr-admin' });
    expect(s.name).toContain('HR & Admin');
  });
});

describe('v5 sources', () => {
  it('maps Workable jobs with India detection', () => {
    const l = mapWorkableJob({ title: 'Marketing Intern', shortcode: 'ABC', city: 'Bengaluru', country: 'India',
      telecommuting: false, department: 'Marketing', employment_type: 'Internship', url: 'https://apply.workable.com/j/ABC',
      published_on: '2026-12-20', description: '<p>SEO</p>', locations: [{ countryCode: 'IN' }] },
      { platform: 'workable', slug: 'apna', name: 'Apna' });
    expect(l.india).toBe(true); expect(l.kind).toBe('intern'); expect(l.companyDirect).toBe(true);
  });
  it('maps Himalayas India internships with stipend + deadline', () => {
    const l = mapHimalayasJob({ title: 'India Intern', companyName: 'BGA', guid: 'g1',
      locationRestrictions: ['India'], employmentType: 'Intern', minSalary: 25000, maxSalary: 25000,
      currency: 'INR', salaryPeriod: 'monthly', pubDate: 1795825590, expiryDate: 1798039733,
      applicationLink: 'https://himalayas.app/x', parentCategories: ['Data Science'], description: 'Research' });
    expect(l.india).toBe(true); expect(l.kind).toBe('intern');
    expect(l.stipend).toContain('25000'); expect(l.deadline).toBeTruthy();
  });
  it('gov portals are official link-outs only', () => {
    expect(GOV_PORTALS.length).toBeGreaterThanOrEqual(5);
    expect(GOV_PORTALS.every((g) => g.url.startsWith('https://'))).toBe(true);
  });
});

import { computeDashboard, stipendHistogram, postedTrend } from '../lib/engine';
describe('v6 dashboard', () => {
  const now = new Date('2026-12-22T12:00:00Z').getTime();
  const rows = [
    enrichListing(L({ id:'d1', title:'Software Intern', company:'Acme', india:true, kind:'intern',
      stipend:'₹20,000/month', postedAt:'2026-12-22T08:00:00Z', source:'Acme', companyDirect:true })),
    enrichListing(L({ id:'d2', title:'Marketing Intern', company:'Beta', india:true, kind:'intern',
      stipend:'₹10,000/month', postedAt:'2026-12-20T08:00:00Z', source:'Remotive', remote:true })),
    enrichListing(L({ id:'d3', title:'Sales Executive', company:'Acme', india:false, kind:'entry',
      stipend:null, postedAt:'2026-12-01T08:00:00Z', source:'Acme', companyDirect:true })),
  ];
  it('KPIs computed real', () => {
    const d = computeDashboard(rows, ['React'], { departments:['it-software'], level:'degree' }, [], {}, now);
    expect(d.kpis.total).toBe(3); expect(d.kpis.india).toBe(2);
    expect(d.kpis.interns).toBe(2); expect(d.kpis.entry).toBe(1);
    expect(d.kpis.newToday).toBe(1); expect(d.kpis.sourcesLive).toBe(2);
    expect(d.kpis.avgStipendInr).toBe(15000); expect(d.kpis.stipendKnown).toBe(2);
  });
  it('charts: department, city, education, work mode, histogram, trend, sources', () => {
    const d = computeDashboard(rows, [], {}, [], {}, now);
    expect(d.byDepartment.find(r=>r.label.includes('IT'))?.count).toBe(1);
    expect(d.educationSplit).toHaveLength(4);
    expect(d.workModeSplit.reduce((a,s)=>a+s.count,0)).toBe(3);
    expect(stipendHistogram(rows).find(b=>b.bucket==='₹10–20k')?.count).toBe(1);
    expect(stipendHistogram(rows).find(b=>b.bucket==='₹20–40k')?.count).toBe(1);
    const trend = postedTrend(rows, 30, now);
    expect(trend).toHaveLength(30);
    expect(trend[trend.length-1]).toEqual({ date:'2026-12-22', count:1 });
    expect(d.sourceContribution[0]).toEqual({ label:'Acme', count:2, sub:'company-direct' });
    expect(d.topCompanies[0].company).toBe('Acme');
    expect(d.hottestDepartments[0].newThisWeek).toBeGreaterThanOrEqual(1);
  });
  it('personal: match distribution, top matches, funnel, checklist', () => {
    const tracked = [
      { listingId:'d1', stage:'Saved' as const, notes:'', addedAt:'2026-12-22', updatedAt:'2026-12-22' },
      { listingId:'d2', stage:'Applied' as const, notes:'', addedAt:'2026-12-22', updatedAt:'2026-12-22' },
    ];
    const d = computeDashboard(rows, ['React'], { departments:['it-software'] },
      tracked, { d1:[true,true,true,false,false,false] }, now);
    expect(d.matchDistribution.reduce((a,b)=>a+b.count,0)).toBe(3);
    expect(d.topMatches[0].id).toBe('d1');
    expect(d.funnel.find(f=>f.stage==='Applied')?.count).toBe(1);
    expect(d.checklistAvg).toBe(25);
  });
  it('empty listings do not crash', () => {
    const d = computeDashboard([], [], {}, [], {}, now);
    expect(d.kpis.total).toBe(0); expect(d.kpis.avgStipendInr).toBeNull();
    expect(d.postedTrend).toHaveLength(30);
  });
});
