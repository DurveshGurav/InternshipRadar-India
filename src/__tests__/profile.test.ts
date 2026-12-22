import { describe, it, expect } from 'vitest';
import { Listing, matchScore, upsertTracked } from '../lib/engine';
import {
  EMPTY_PROFILE, UserProfile, makeSkill, skillWeight, skillStrength,
  profileCompleteness, readinessScore, suggestedSkills, skillsFromResume,
  upsertSkill, removeSkill, timeAgo, waitingDays, applicationTimeline,
  actionNeeded, exportProfile, importProfile, TrackedTiming,
} from '../lib/profile';

const listing = (patch: Partial<Listing> = {}): Listing => ({
  id: 'l1', title: 'React Intern', company: 'Acme', location: 'Pune, India',
  india: true, remote: false, stipend: '₹15,000/month', source: 'Test',
  url: 'https://example.com', postedAt: '2026-12-20T00:00:00Z', deadline: null,
  tags: [], description: 'React JavaScript role', kind: 'intern', ...patch,
});
const fullProfile: UserProfile = {
  ...EMPTY_PROFILE, name: 'Test Student', email: 'a@b.com', phone: '9876543210',
  city: 'Pune', college: 'ABC College', course: 'BTech CSE', graduationYear: '2027',
  score: '8.5 CGPA', languages: ['English', 'Hindi'], github: 'github.com/x',
  availability: 'immediate', durationMonths: 6, departments: ['it-software'],
  preferredCities: ['Pune'],
};

describe('v7 profile & skills', () => {
  it('completeness: empty low, full profile 100 with 5+ proof skills', () => {
    expect(profileCompleteness(EMPTY_PROFILE, []).pct).toBeLessThan(20);
    const skills = ['React', 'JavaScript', 'Python', 'Git', 'SQL']
      .map((n) => ({ ...makeSkill(n), proof: 'github.com/x' }));
    const c = profileCompleteness(fullProfile, skills);
    expect(c.pct).toBe(100);
    expect(c.missing).toEqual([]);
    expect(readinessScore(fullProfile, skills)).toBeGreaterThan(70);
  });
  it('skill weight: expert+experience+proof beats beginner', () => {
    const beginner = makeSkill('React'); beginner.proficiency = 'Beginner'; beginner.experienceMonths = 0;
    const expert = { ...makeSkill('React'), proficiency: 'Expert' as const, experienceMonths: 24, proof: 'x', certificate: true };
    expect(skillWeight(beginner)).toBeLessThan(0.6);
    expect(skillWeight(expert)).toBe(1);
    expect(skillStrength([expert])).toBeGreaterThan(skillStrength([beginner]));
    expect(skillStrength([])).toBe(0);
  });
  it('weighted skills drive match %', () => {
    const l = listing();
    const strong = matchScore(l, ['React', 'JavaScript'],
      { departments: ['it-software'], skillWeights: { React: 1, JavaScript: 1 } });
    const weak = matchScore(l, ['React', 'JavaScript'],
      { departments: ['it-software'], skillWeights: { React: 0.45, JavaScript: 0.45 } });
    expect(strong.score).toBeGreaterThan(weak.score);
    expect(strong.breakdown.skills).toBeGreaterThan(weak.breakdown.skills);
  });
  it('suggested skills by department, excluding owned; resume autofill', () => {
    const owned = [makeSkill('React')];
    const sug = suggestedSkills(['it-software', 'marketing'], owned);
    expect(sug).toContain('Python');
    expect(sug).toContain('SEO');
    expect(sug).not.toContain('React');
    const fromResume = skillsFromResume('I know Python, SQL and Git well', owned);
    expect(fromResume.map((s) => s.name)).toEqual(expect.arrayContaining(['React', 'Python', 'SQL', 'Git']));
  });
  it('upsert/remove skill dedupes case-insensitively', () => {
    let skills = upsertSkill([], makeSkill('Excel'));
    skills = upsertSkill(skills, { ...makeSkill('excel'), proficiency: 'Advanced' });
    expect(skills).toHaveLength(1);
    expect(skills[0].proficiency).toBe('Advanced');
    expect(removeSkill(skills, 'EXCEL')).toEqual([]);
  });
  it('export/import round-trip + rejects junk', () => {
    const skills = [makeSkill('React')];
    const parsed = importProfile(exportProfile(fullProfile, skills));
    expect(parsed?.profile.name).toBe('Test Student');
    expect(parsed?.skills[0].name).toBe('React');
    expect(importProfile('{"hello":1}')).toBeNull();
    expect(importProfile('not json')).toBeNull();
  });
});

describe('v7 offer timing', () => {
  const now = new Date('2026-12-22T10:00:00Z').getTime();
  it('timeAgo + waiting days', () => {
    expect(timeAgo('2026-12-22T01:00:00Z', now)).toBe('today');
    expect(timeAgo('2026-12-19T10:00:00Z', now)).toBe('3 days ago');
    expect(timeAgo(null, now)).toBe('date not listed');
    const item: TrackedTiming = {
      listingId: 'l1', stage: 'Applied', notes: '', addedAt: '2026-12-10T00:00:00Z',
      updatedAt: '2026-12-12T00:00:00Z', appliedAt: '2026-12-12T10:00:00Z',
    };
    expect(waitingDays(item, now)).toBe(10);
    expect(waitingDays({ ...item, offerAt: '2026-12-21T00:00:00Z' }, now)).toBeNull();
  });
  it('stage change records history + appliedAt', () => {
    let items = upsertTracked([], 'l1', 'Saved', new Date('2026-12-10T00:00:00Z'));
    items = upsertTracked(items, 'l1', 'Applied', new Date('2026-12-12T00:00:00Z'));
    expect(items[0].appliedAt).toContain('2026-12-12');
    expect(items[0].stageHistory?.map((h) => h.stage)).toEqual(['Saved', 'Applied']);
  });
  it('timeline ordered: posted → saved → applied → interview → offer → joining', () => {
    const item: TrackedTiming = {
      listingId: 'l1', stage: 'Interview', notes: '', addedAt: '2026-12-21T00:00:00Z',
      updatedAt: '2026-12-22T00:00:00Z', appliedAt: '2026-12-21T12:00:00Z',
      interviewAt: '2026-12-24T10:00:00', offerAt: '2026-12-26T00:00:00Z',
      offerStipend: '₹15,000/month', joiningDate: '2027-01-05',
      stageHistory: [{ stage: 'Saved', at: '2026-12-21T00:00:00Z' }, { stage: 'Applied', at: '2026-12-21T12:00:00Z' }],
    };
    const labels = applicationTimeline(item, listing()).map((e) => e.label);
    expect(labels[0]).toBe('Offer posted');
    expect(labels).toContain('Offer received 🎉');
    expect(labels[labels.length - 1]).toBe('Joining date');
  });
  it('action needed: deadline, follow-up, interview, waiting', () => {
    const byId = new Map([['l1', listing({ deadline: '2026-12-23T00:00:00Z' })],
      ['l2', listing({ id: 'l2' })], ['l3', listing({ id: 'l3' })]]);
    const tracked: TrackedTiming[] = [
      { listingId: 'l1', stage: 'Saved', notes: '', addedAt: '2026-12-20T00:00:00Z', updatedAt: '2026-12-20T00:00:00Z' },
      { listingId: 'l2', stage: 'Applied', notes: '', addedAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-02T00:00:00Z', appliedAt: '2026-12-02T00:00:00Z', followUpAt: '2026-12-21' },
      { listingId: 'l3', stage: 'Interview', notes: '', addedAt: '2026-12-01T00:00:00Z',
        updatedAt: '2026-12-02T00:00:00Z', interviewAt: '2026-12-23T10:00:00' },
    ];
    const kinds = actionNeeded(tracked, byId, now).map((a) => a.kind);
    expect(kinds).toContain('deadline');
    expect(kinds).toContain('follow-up');
    expect(kinds).toContain('interview');
  });
});
