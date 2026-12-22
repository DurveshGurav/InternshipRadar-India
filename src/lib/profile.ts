// InternshipRadar India v7 — My Profile & Skills (main personal hub).
// Pure functions only: profile completeness, skill strength/weights,
// suggested skills by department, offer-timing / action-needed logic,
// export/import validation. Persistence lives in the UI layer (localStorage).
import {
  Listing, TrackedItem, Stage, DepartmentId, EducationLevel, WorkMode,
  daysUntil, extractSkills,
} from './engine';

// ---------- Personal details ----------
export interface UserProfile {
  name: string; email: string; phone: string; city: string;
  level: EducationLevel; college: string; course: string;
  graduationYear: string; score: string; // CGPA / % optional, free text
  languages: string[]; github: string; linkedin: string; portfolio: string;
  availability: 'immediate' | 'from-date' | '';
  availableFrom: string; // ISO date
  durationMonths: number; // 0 = not set
  departments: DepartmentId[];
  preferredCities: string[];
  workModePref: WorkMode | 'all';
  minStipend: number; // ₹/month, 0 = any
}
export const EMPTY_PROFILE: UserProfile = {
  name: '', email: '', phone: '', city: '', level: 'degree', college: '',
  course: '', graduationYear: '', score: '', languages: [], github: '',
  linkedin: '', portfolio: '', availability: '', availableFrom: '',
  durationMonths: 0, departments: [], preferredCities: [],
  workModePref: 'all', minStipend: 0,
};

// ---------- Skills (MAIN section) ----------
export type Proficiency = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
export const PROFICIENCIES: Proficiency[] = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
export type SkillCategory = 'Technical' | 'Tools' | 'Soft' | 'Languages';
export const SKILL_CATEGORIES: SkillCategory[] = ['Technical', 'Tools', 'Soft', 'Languages'];

export interface SkillEntry {
  name: string;
  category: SkillCategory;
  proficiency: Proficiency;
  experienceMonths: number;
  proof: string;       // project / proof link or note
  certificate: boolean;
}
export const makeSkill = (name: string, category: SkillCategory = 'Technical'): SkillEntry => ({
  name, category, proficiency: 'Intermediate', experienceMonths: 6, proof: '', certificate: false,
});

const PROF_WEIGHT: Record<Proficiency, number> = {
  Beginner: 0.45, Intermediate: 0.7, Advanced: 0.9, Expert: 1,
};
/** 0–1 weight for match scoring: proficiency base + experience bonus + proof/cert. */
export function skillWeight(s: SkillEntry): number {
  const expBonus = Math.min(0.2, (s.experienceMonths / 24) * 0.2); // 2 yrs = +0.2
  const proofBonus = (s.proof.trim() ? 0.05 : 0) + (s.certificate ? 0.05 : 0);
  return Math.min(1, Math.round((PROF_WEIGHT[s.proficiency] + expBonus + proofBonus) * 100) / 100);
}
export function skillWeights(skills: SkillEntry[]): Record<string, number> {
  return Object.fromEntries(skills.map((s) => [s.name, skillWeight(s)]));
}
/** 0–100 overall skill strength: breadth + depth + proof. */
export function skillStrength(skills: SkillEntry[]): number {
  if (!skills.length) return 0;
  const depth = skills.reduce((a, s) => a + skillWeight(s), 0) / skills.length; // 0–1
  const breadth = Math.min(1, skills.length / 10);
  const proof = skills.filter((s) => s.proof.trim() || s.certificate).length / skills.length;
  return Math.round((depth * 0.55 + breadth * 0.3 + proof * 0.15) * 100);
}
export function topSkills(skills: SkillEntry[], n = 5): SkillEntry[] {
  return [...skills].sort((a, b) => skillWeight(b) - skillWeight(a)).slice(0, n);
}
export function upsertSkill(skills: SkillEntry[], entry: SkillEntry): SkillEntry[] {
  const key = entry.name.trim().toLowerCase();
  if (!key) return skills;
  const existing = skills.findIndex((s) => s.name.toLowerCase() === key);
  if (existing >= 0) return skills.map((s, i) => (i === existing ? { ...entry, name: s.name } : s));
  return [...skills, { ...entry, name: entry.name.trim() }];
}
export function removeSkill(skills: SkillEntry[], name: string): SkillEntry[] {
  return skills.filter((s) => s.name.toLowerCase() !== name.toLowerCase());
}
/** Resume paste → skill entries (keeps existing entries untouched, adds new). */
export function skillsFromResume(text: string, existing: SkillEntry[]): SkillEntry[] {
  let out = existing;
  for (const name of extractSkills(text)) {
    if (!out.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      out = [...out, makeSkill(name, categoryOfSkill(name))];
    }
  }
  return out;
}
export function categoryOfSkill(name: string): SkillCategory {
  const n = name.toLowerCase();
  if (['english', 'hindi', 'marathi', 'tamil', 'telugu', 'kannada', 'bengali', 'gujarati'].includes(n)) return 'Languages';
  if (['communication', 'problem solving', 'teamwork', 'leadership', 'presentation'].includes(n)) return 'Soft';
  if (['figma', 'git', 'docker', 'aws', 'excel', 'power bi', 'tableau', 'tally', 'canva', 'photoshop'].includes(n)) return 'Tools';
  return 'Technical';
}

// Suggested skills per department — one-tap add (student-relevant, India).
export const SUGGESTED_SKILLS: Partial<Record<DepartmentId, string[]>> = {
  'it-software': ['JavaScript', 'React', 'Python', 'Java', 'SQL', 'Git', 'HTML', 'CSS', 'Node.js', 'Problem Solving'],
  'data-analytics': ['Python', 'SQL', 'Data Analysis', 'Machine Learning', 'Excel', 'Power BI', 'Communication'],
  'design-creative': ['Figma', 'Canva', 'Photoshop', 'UI Design', 'Communication'],
  'product-project': ['Communication', 'Data Analysis', 'Excel', 'Problem Solving', 'Presentation'],
  'marketing': ['Marketing', 'SEO', 'Social Media', 'Content Writing', 'Canva', 'Communication'],
  'sales-business': ['Communication', 'Hindi', 'English', 'Excel', 'Presentation'],
  'hr-admin': ['Communication', 'Excel', 'English', 'Hindi', 'Teamwork'],
  'finance-accounts': ['Excel', 'Tally', 'Accounting', 'SQL', 'Data Analysis'],
  'operations-supply': ['Excel', 'Communication', 'Hindi', 'Problem Solving'],
  'customer-support': ['Communication', 'Hindi', 'English', 'Teamwork'],
  'core-engineering': ['Problem Solving', 'Excel', 'Communication'],
  'healthcare': ['Communication', 'English', 'Hindi'],
  'education-training': ['Communication', 'English', 'Hindi', 'Presentation'],
  'content-media': ['Content Writing', 'English', 'Hindi', 'Social Media', 'Canva'],
  'legal': ['English', 'Communication', 'Presentation'],
  'hospitality-retail': ['Communication', 'Hindi', 'English', 'Teamwork'],
};
export function suggestedSkills(departments: DepartmentId[], owned: SkillEntry[]): string[] {
  const have = new Set(owned.map((s) => s.name.toLowerCase()));
  const out: string[] = [];
  for (const d of departments) {
    for (const s of SUGGESTED_SKILLS[d] ?? []) {
      if (!have.has(s.toLowerCase()) && !out.includes(s)) out.push(s);
    }
  }
  return out;
}

// ---------- Completeness / readiness / tips ----------
export interface Completeness { pct: number; missing: string[]; done: string[] }
export function profileCompleteness(p: UserProfile, skills: SkillEntry[]): Completeness {
  const checks: [string, boolean][] = [
    ['Your name', !!p.name.trim()],
    ['Email', /.+@.+\..+/.test(p.email)],
    ['Phone / WhatsApp', p.phone.replace(/\D/g, '').length >= 10],
    ['Your city', !!p.city.trim()],
    ['College / institute', !!p.college.trim()],
    ['Course / branch', !!p.course.trim()],
    ['Graduation year', !!p.graduationYear.trim()],
    ['CGPA / percentage', !!p.score.trim()],
    ['Languages you speak', p.languages.length > 0],
    ['GitHub / LinkedIn / portfolio link', !!(p.github.trim() || p.linkedin.trim() || p.portfolio.trim())],
    ['Availability (when you can start)', !!p.availability],
    ['Internship duration you can do', p.durationMonths > 0],
    ['Preferred department', p.departments.length > 0],
    ['Preferred cities / WFH choice', p.preferredCities.length > 0 || p.workModePref !== 'all'],
    ['At least 5 skills', skills.length >= 5],
    ['Skill with project proof or certificate', skills.some((s) => s.proof.trim() || s.certificate)],
  ];
  const done = checks.filter(([, ok]) => ok).map(([label]) => label);
  const missing = checks.filter(([, ok]) => !ok).map(([label]) => label);
  return { pct: Math.round((done.length / checks.length) * 100), missing, done };
}
/** Application readiness 0–100: profile + skills + proof + preferences. */
export function readinessScore(p: UserProfile, skills: SkillEntry[]): number {
  const comp = profileCompleteness(p, skills).pct;
  const strength = skillStrength(skills);
  return Math.round(comp * 0.55 + strength * 0.45);
}
export function profileTips(p: UserProfile, skills: SkillEntry[]): string[] {
  const tips: string[] = [];
  const { missing } = profileCompleteness(p, skills);
  if (missing.length) tips.push(`Add: ${missing.slice(0, 3).join(', ')} — complete profiles get better matches.`);
  if (skills.length < 5) tips.push('Add at least 5 skills — match % needs skills to work with.');
  if (skills.length && !skills.some((s) => s.proof.trim())) {
    tips.push('Add a project link/note as proof for your top skill — recruiters trust proof over claims.');
  }
  if (skills.some((s) => s.proficiency === 'Beginner')) {
    tips.push('Beginner skills count less in match — build one small project to level up.');
  }
  if (!p.availability) tips.push('Set availability — companies filter for students who can start soon.');
  if (!p.departments.length) tips.push('Pick your department — it is 40% of every match score.');
  if (!tips.length) tips.push('Profile looks strong. Keep applying to top matches and follow up on time.');
  return tips;
}

// ---------- Offer timing tracker ----------
export interface StageEvent { stage: Stage; at: string }
export interface TimingFields {
  appliedAt?: string; interviewAt?: string; followUpAt?: string;
  offerAt?: string; offerStipend?: string; joiningDate?: string;
  stageHistory?: StageEvent[];
}
export type TrackedTiming = TrackedItem & TimingFields;

export function withStageChange(item: TrackedTiming, stage: Stage, now = new Date()): TrackedTiming {
  const iso = now.toISOString();
  const history = item.stageHistory ?? [{ stage: item.stage, at: item.addedAt }];
  return {
    ...item, stage, updatedAt: iso,
    stageHistory: stage === item.stage ? history : [...history, { stage, at: iso }],
    appliedAt: stage === 'Applied' && !item.appliedAt ? iso : item.appliedAt,
  };
}
export function timeAgo(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return 'date not listed';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 'date not listed';
  const days = Math.floor((now - t) / 86400000);
  if (days < 0) return 'coming up';
  if (days === 0) return 'today';
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? '1 month ago' : `${months} months ago`;
}
export function waitingDays(item: TrackedTiming, now = Date.now()): number | null {
  const since = item.appliedAt ?? (item.stage !== 'Saved' ? item.updatedAt : null);
  if (!since || item.stage === 'Rejected' || item.offerAt) return null;
  const d = Math.floor((now - new Date(since).getTime()) / 86400000);
  return Number.isNaN(d) ? null : Math.max(0, d);
}
export interface TimelineEvent { label: string; at: string; detail?: string }
export function applicationTimeline(item: TrackedTiming, listing?: Listing): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  if (listing?.postedAt) events.push({ label: 'Offer posted', at: listing.postedAt, detail: timeAgo(listing.postedAt) });
  events.push({ label: 'Saved by you', at: item.addedAt });
  for (const h of item.stageHistory ?? []) {
    if (h.stage !== 'Saved') events.push({ label: `Moved to ${h.stage}`, at: h.at });
  }
  if (item.appliedAt && !(item.stageHistory ?? []).some((h) => h.stage === 'Applied')) {
    events.push({ label: 'Applied', at: item.appliedAt });
  }
  if (item.interviewAt) events.push({ label: 'Interview', at: item.interviewAt });
  if (item.followUpAt) events.push({ label: 'Follow-up reminder', at: item.followUpAt });
  if (item.offerAt) events.push({
    label: 'Offer received 🎉', at: item.offerAt,
    detail: item.offerStipend ? `Stipend offered: ${item.offerStipend}` : undefined,
  });
  if (item.joiningDate) events.push({ label: 'Joining date', at: item.joiningDate });
  if (listing?.deadline) events.push({ label: 'Application deadline', at: listing.deadline });
  return events
    .filter((e) => !Number.isNaN(new Date(e.at).getTime()))
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

export interface ActionItem {
  kind: 'deadline' | 'follow-up' | 'interview' | 'waiting';
  listingId: string; title: string; company: string; message: string; urgency: number;
}
export function actionNeeded(
  tracked: TrackedTiming[], byId: Map<string, Listing>, now = Date.now(),
): ActionItem[] {
  const out: ActionItem[] = [];
  for (const t of tracked) {
    const l = byId.get(t.listingId);
    const title = l?.title ?? 'Saved listing'; const company = l?.company ?? '';
    if (l?.deadline && t.stage === 'Saved') {
      const d = daysUntil(l.deadline, now);
      if (d !== null && d >= 0 && d <= 3) out.push({
        kind: 'deadline', listingId: t.listingId, title, company, urgency: 3 - d,
        message: d === 0 ? 'Deadline TODAY — apply now' : `Deadline in ${d} day${d === 1 ? '' : 's'} — apply soon`,
      });
    }
    if (t.followUpAt && t.stage !== 'Rejected' && !t.offerAt) {
      const d = daysUntil(t.followUpAt, now);
      if (d !== null && d <= 0) out.push({
        kind: 'follow-up', listingId: t.listingId, title, company, urgency: 2,
        message: d === 0 ? 'Follow up today' : `Follow-up overdue by ${-d} day${d === -1 ? '' : 's'}`,
      });
    }
    if (t.interviewAt) {
      const d = daysUntil(t.interviewAt, now);
      if (d !== null && d >= 0 && d <= 7) out.push({
        kind: 'interview', listingId: t.listingId, title, company, urgency: 3,
        message: d === 0 ? 'Interview TODAY — all the best!' : `Interview in ${d} day${d === 1 ? '' : 's'} — prepare`,
      });
    }
    const wait = waitingDays(t, now);
    if (wait !== null && wait >= 7 && !t.followUpAt) out.push({
      kind: 'waiting', listingId: t.listingId, title, company, urgency: 1,
      message: `Waiting ${wait} days since applying — consider a polite follow-up`,
    });
  }
  return out.sort((a, b) => b.urgency - a.urgency);
}

// ---------- Export / import ----------
export interface ProfileExport {
  app: 'internshipradar-india'; version: 7; exportedAt: string;
  profile: UserProfile; skills: SkillEntry[];
}
export function exportProfile(p: UserProfile, skills: SkillEntry[], now = new Date()): string {
  return JSON.stringify({
    app: 'internshipradar-india', version: 7, exportedAt: now.toISOString(), profile: p, skills,
  } satisfies ProfileExport, null, 2);
}
export function importProfile(json: string): { profile: UserProfile; skills: SkillEntry[] } | null {
  try {
    const data = JSON.parse(json) as Partial<ProfileExport>;
    if (data.app !== 'internshipradar-india' || !data.profile || !Array.isArray(data.skills)) return null;
    const profile: UserProfile = { ...EMPTY_PROFILE, ...data.profile };
    const skills = data.skills
      .filter((s): s is SkillEntry => !!s && typeof s.name === 'string' && !!s.name.trim())
      .map((s) => ({
        name: s.name.trim(),
        category: SKILL_CATEGORIES.includes(s.category) ? s.category : categoryOfSkill(s.name),
        proficiency: PROFICIENCIES.includes(s.proficiency) ? s.proficiency : 'Intermediate',
        experienceMonths: Math.max(0, Number(s.experienceMonths) || 0),
        proof: typeof s.proof === 'string' ? s.proof : '',
        certificate: !!s.certificate,
      }));
    return { profile, skills };
  } catch { return null; }
}
