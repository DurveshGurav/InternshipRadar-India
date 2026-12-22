// InternshipRadar India — core engine: match scoring, filtering, tracking, stats.
// Pure functions only (no DOM, no network) so every rule is unit-testable.

export interface Listing {
  id: string;
  title: string;
  company: string;
  location: string;          // human readable
  india: boolean;            // explicitly India / India-eligible
  remote: boolean;
  stipend: string | null;    // as published by source, never invented
  source: string;            // API name, or company name for company-direct boards
  url: string;               // real apply/detail URL from the API
  postedAt: string | null;   // ISO date
  deadline: string | null;   // ISO date if the source publishes one
  tags: string[];
  description: string;
  kind: 'intern' | 'entry' | 'job';
  sample?: boolean;
  companyDirect?: boolean;   // fetched from the company's own career board API
  city?: string | null;      // normalised city bucket (see cityOf)
  salaryMonthlyInr?: number | null; // approx, for sorting only — display uses stipend
  education?: EducationLevel[];    // inferred eligibility (see inferEducation)
  workMode?: WorkMode;
  durationMonths?: number | null;  // parsed from posting text when stated
  fresherFriendly?: boolean;
  department?: DepartmentId;       // inferred department (see inferDepartment)
}

export type EducationLevel = '12th' | 'diploma' | 'degree' | 'pg' | 'any';
export type WorkMode = 'remote' | 'hybrid' | 'onsite';
export const EDUCATION_LABELS: Record<EducationLevel, string> = {
  '12th': '12th pass', diploma: 'Diploma / Polytechnic', degree: 'Degree (BTech/BSc/BCA)',
  pg: 'PG (MTech/MBA/MSc)', any: 'Any student',
};


// ---- v4: departments are the main categories ----
// Taxonomy adapted from LinkedIn job functions (Accounting, Administrative,
// Arts & Design, Business Development, Education, Engineering, Finance,
// Healthcare, HR, IT, Legal, Marketing, Media, Operations, Product, Sales,
// Support...) and WorkIndia's India-first role categories (Sales & Marketing,
// Tele-caller/BPO, Back Office, Accounts, Technician/ITI, Counter Sales/Retail,
// Receptionist/Front Office, Business Development, Online Marketing),
// consolidated into 16 student-friendly departments.
export type DepartmentId =
  | 'it-software' | 'data-analytics' | 'design-creative' | 'product-project'
  | 'marketing' | 'sales-business' | 'hr-admin' | 'finance-accounts'
  | 'operations-supply' | 'customer-support' | 'core-engineering'
  | 'healthcare' | 'education-training' | 'content-media' | 'legal'
  | 'hospitality-retail' | 'other';

export interface Department {
  id: DepartmentId; label: string; icon: string; blurb: string;
  keywords: string[]; // title/tag/description signals, strongest first
}

export const DEPARTMENTS: Department[] = [
  { id: 'it-software', label: 'IT & Software', icon: '💻', blurb: 'Development, QA, DevOps, IT support',
    keywords: ['software engineer','software developer','software development','sde','full stack','full-stack','frontend','front-end','backend','back-end','web developer','app developer','android developer','ios developer','mobile developer','devops','site reliability','sre','qa engineer','quality assurance','test engineer','automation tester','system administrator','it support','technical support engineer','solutions engineer','implementation engineer','forward deployed','cloud engineer','platform engineer','security engineer','cybersecurity','sdet','tech & ds','information technology','engineering - software','software','developer','programmer','coding'] },
  { id: 'data-analytics', label: 'Data & Analytics', icon: '📊', blurb: 'Data, BI, ML/AI, research analytics',
    keywords: ['data analyst','data scientist','data engineer','machine learning','ml engineer','ai engineer','artificial intelligence','business analyst','business intelligence','bi analyst','mis executive','reporting analyst','product analyst','analytics','data science','statistician','research analyst','deep learning','nlp','computer vision','applied scientist','applied science','data & ai'] },
  { id: 'design-creative', label: 'Design & Creative', icon: '🎨', blurb: 'UI/UX, graphic, product & brand design',
    keywords: ['ui/ux','ux designer','ui designer','product designer','graphic designer','visual designer','brand designer','web designer','motion designer','illustrator','design intern','designer','creative designer','arts and design','product design','creative'] },
  { id: 'product-project', label: 'Product & Project', icon: '🧭', blurb: 'Product management, program & project roles',
    keywords: ['product manager','product management','associate product','program manager','project manager','project management','product owner','scrum master','founder\'s office','chief of staff','strategy and operations','business operations','bizops'] },
  { id: 'marketing', label: 'Marketing', icon: '📣', blurb: 'Digital, growth, SEO, brand & performance',
    keywords: ['digital marketing','performance marketing','growth marketing','marketing executive','marketing intern','seo','social media marketing','brand marketing','content marketing','email marketing','crm marketing','lifecycle marketing','online marketing','branding','growth lead','growth','marketing'] },
  { id: 'sales-business', label: 'Sales & Business Development', icon: '🤝', blurb: 'Sales, BD, field sales, retail sales',
    keywords: ['business development','sales executive','sales intern','inside sales','field sales','counter sales','retail sales','sales representative','account executive','account manager','sdr','bdr','sales development','tele sales','telesales','sales & marketing','sales and marketing','relationship manager','partnerships','sales'] },
  { id: 'hr-admin', label: 'HR & Admin', icon: '🧑‍💼', blurb: 'HR, recruitment, back office, front office',
    keywords: ['human resources','hr executive','hr intern','hr generalist','talent acquisition','recruiter','recruitment','people operations','back office','front office','receptionist','office administrator','administrative','admin executive','data entry','computer operator','office boy','peon','helper','hrbp','hr business partnering','executive assistant','admin'] },
  { id: 'finance-accounts', label: 'Finance & Accounts', icon: '🧮', blurb: 'Accounting, finance, banking, audit, tax',
    keywords: ['accountant','accounts executive','accounting','finance executive','financial analyst','finance intern','auditor','audit','tax','payroll','bookkeeping','banking','insurance','fp&a','equity research','investment analyst','collections','collection manager','lending','credit risk','risk management','wealth','underwriter','taxops','financial services','accounts','finance'] },
  { id: 'operations-supply', label: 'Operations & Supply Chain', icon: '🏭', blurb: 'Operations, logistics, warehouse, delivery',
    keywords: ['operations executive','operations intern','supply chain','logistics','warehouse','procurement','purchasing','distribution','inventory','delivery executive','delivery boy','pick up boy','driver','manufacturing','production','demand planning','commerce platform','operations'] },
  { id: 'customer-support', label: 'Customer Support', icon: '🎧', blurb: 'Customer success, BPO, telecalling, support',
    keywords: ['customer support','customer success','customer service','customer care','telecaller','tele-caller','bpo','call center','call centre','support executive','voice process','non-voice','chat support','support'] },
  { id: 'core-engineering', label: 'Core Engineering', icon: '⚙️', blurb: 'Mechanical, electrical, civil, technician/ITI',
    keywords: ['mechanical engineer','electrical engineer','civil engineer','electronics engineer','chemical engineer','technician','iti','maintenance engineer','site engineer','structural engineer','embedded engineer','hardware engineer','core engineering','engineering'] },
  { id: 'healthcare', label: 'Healthcare', icon: '🏥', blurb: 'Medical, nursing, pharma, health services',
    keywords: ['nurse','nursing','doctor','physician','pharmacist','pharma','medical','healthcare','clinical','hospital','lab technician','physiotherapist','dentist'] },
  { id: 'education-training', label: 'Education & Training', icon: '🎓', blurb: 'Teaching, tutoring, training, coaching',
    keywords: ['teacher','teaching','tutor','trainer','training','education','faculty','instructor','coach','academic counsellor','academic counselor','mentor'] },
  { id: 'content-media', label: 'Content & Media', icon: '✍️', blurb: 'Writing, editing, video, PR, social content',
    keywords: ['content writer','content writing','copywriter','technical writer','editor','writing','journalist','video editor','social media executive','public relations','media and communication','communications','lead copy','copy','content'] },
  { id: 'legal', label: 'Legal', icon: '⚖️', blurb: 'Legal, compliance, paralegal, policy',
    keywords: ['legal intern','legal executive','paralegal','compliance','lawyer','advocate','legal','policy'] },
  { id: 'hospitality-retail', label: 'Hospitality & Retail', icon: '🛎️', blurb: 'Hotel, cook/chef, store, retail & service',
    keywords: ['cook','chef','hotel','hospitality','restaurant','store executive','retail executive','housekeeping','waiter','barista','cashier','retail'] },
  { id: 'other', label: 'Other', icon: '◎', blurb: 'Roles that do not fit a department yet',
    keywords: [] },
];

export const DEPARTMENT_LABELS: Record<DepartmentId, string> =
  Object.fromEntries(DEPARTMENTS.map((d) => [d.id, d.label])) as Record<DepartmentId, string>;
export const departmentById = (id: DepartmentId): Department =>
  DEPARTMENTS.find((d) => d.id === id) ?? DEPARTMENTS[DEPARTMENTS.length - 1];

/**
 * Infer a listing's department from published function/team tags first,
 * then title, then description. Keyword scoring with title/tag weight —
 * a "Sales Engineer" lands in Sales, a "Data Analyst" in Data, not IT.
 * Always labelled "inferred" in the UI; sources publish no standard field.
 */
export function inferDepartment(
  l: Pick<Listing, 'title' | 'tags' | 'description'>,
): DepartmentId {
  const title = ` ${l.title.toLowerCase()} `;
  const tags = ` ${l.tags.join(' ').toLowerCase()} `;
  const desc = ` ${l.description.slice(0, 600).toLowerCase()} `;
  let best: DepartmentId = 'other'; let bestScore = 0;
  for (const dept of DEPARTMENTS) {
    if (dept.id === 'other') continue;
    let score = 0;
    for (const kw of dept.keywords) {
      if (hasWord(title, kw)) score += 10;
      if (hasWord(tags, kw)) score += 8;
      if (hasWord(desc, kw)) score += 1;
    }
    if (score > bestScore) { bestScore = score; best = dept.id; }
  }
  return best;
}

export function departmentOf(l: Listing): DepartmentId {
  return l.department ?? inferDepartment(l);
}

export function departmentCounts(
  listings: Listing[],
): { id: DepartmentId; label: string; icon: string; count: number; indiaCount: number; internCount: number }[] {
  return DEPARTMENTS.map((d) => {
    const rows = listings.filter((l) => departmentOf(l) === d.id);
    return {
      id: d.id, label: d.label, icon: d.icon,
      count: rows.length,
      indiaCount: rows.filter((l) => l.india).length,
      internCount: rows.filter((l) => l.kind === 'intern').length,
    };
  }).filter((d) => d.count > 0 || d.id !== 'other')
    .sort((a, b) => b.indiaCount - a.indiaCount || b.count - a.count);
}

export type Stage = 'Saved' | 'Applied' | 'OA / Assignment' | 'Interview' | 'Offer' | 'Rejected';
export const STAGES: Stage[] = ['Saved', 'Applied', 'OA / Assignment', 'Interview', 'Offer', 'Rejected'];

export interface TrackedItem {
  listingId: string;
  stage: Stage;
  notes: string;
  addedAt: string;
  updatedAt: string;
  // v7 offer-timing fields (all optional, user-entered)
  appliedAt?: string; interviewAt?: string; followUpAt?: string;
  offerAt?: string; offerStipend?: string; joiningDate?: string;
  stageHistory?: { stage: Stage; at: string }[];
}

export interface AlertRule {
  id: string;
  keyword: string;
  location: 'india' | 'remote' | 'all';
  minMatch: number;
}

// Skill dictionary: canonical name -> aliases found in postings / resumes.
export const SKILL_DICT: Record<string, string[]> = {
  JavaScript: ['javascript', 'js', 'es6'],
  TypeScript: ['typescript', 'ts'],
  React: ['react', 'reactjs', 'react.js'],
  'Node.js': ['node', 'nodejs', 'node.js'],
  Python: ['python'],
  Java: ['java'],
  'C++': ['c++', 'cpp'],
  SQL: ['sql', 'mysql', 'postgres', 'postgresql'],
  MongoDB: ['mongodb', 'mongo'],
  HTML: ['html', 'html5'],
  CSS: ['css', 'css3', 'tailwind'],
  Git: ['git', 'github'],
  Docker: ['docker', 'kubernetes'],
  AWS: ['aws', 'amazon web services'],
  'Machine Learning': ['machine learning', 'ml', 'deep learning', 'tensorflow', 'pytorch'],
  'Data Analysis': ['data analysis', 'pandas', 'excel', 'power bi', 'tableau'],
  Figma: ['figma', 'ui/ux', 'ux design', 'ui design'],
  Flutter: ['flutter', 'dart'],
  Android: ['android', 'kotlin'],
  'REST APIs': ['rest api', 'restful', 'api development'],
  Testing: ['testing', 'jest', 'selenium', 'qa'],
  Marketing: ['marketing', 'seo', 'social media', 'content writing'],
  Communication: ['communication'],
  'Problem Solving': ['problem solving', 'dsa', 'data structures', 'algorithms'],
};

export const ALL_SKILLS = Object.keys(SKILL_DICT);

function hasWord(haystack: string, needle: string): boolean {
  const esc = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9+#])${esc}([^a-z0-9+#]|$)`, 'i').test(haystack);
}

/** Extract canonical skills mentioned in free text (resume paste, job description). */
export function extractSkills(text: string): string[] {
  if (!text) return [];
  const lower = ` ${text.toLowerCase()} `;
  const found: string[] = [];
  for (const [skill, aliases] of Object.entries(SKILL_DICT)) {
    if (aliases.some((a) => hasWord(lower, a))) found.push(skill);
  }
  return found;
}

export interface MatchBreakdown {
  department: number; // points earned
  skills: number;
  education: number;
  location: number;
}
export interface MatchResult {
  score: number; // 0-100
  matched: string[];
  missing: string[];
  listingSkills: string[];
  department: DepartmentId;
  departmentFit: boolean;
  breakdown: MatchBreakdown;
}

/** Student profile driving match: department first, skills secondary. */
export interface MatchProfile {
  departments?: DepartmentId[];      // "My department" multi-select
  level?: EducationLevel;            // 12th / diploma / degree / PG
  preferredWorkMode?: WorkMode | 'all';
  preferredCity?: string;            // city bucket or 'all'
  skillWeights?: Record<string, number>; // v7: proficiency+experience weight 0-1 per skill
}

/**
 * Match score (v4) = department fit 40 + skills 35 + education 15 +
 * location/work-mode 10, when a department profile is set.
 * With no department selected it falls back to the v3 skill-only score
 * (share of listing skills held, title bonus, neutral 50 when unknown),
 * so existing behaviour/tests are preserved.
 */
export function matchScore(
  listing: Listing, userSkills: string[], profile: MatchProfile = {},
): MatchResult {
  const text = `${listing.title} ${listing.tags.join(' ')} ${listing.description}`;
  const listingSkills = extractSkills(text);
  const userSet = new Set(userSkills);
  const matched = listingSkills.filter((s) => userSet.has(s));
  const missing = listingSkills.filter((s) => !userSet.has(s));
  const department = departmentOf(listing);
  const myDepts = profile.departments ?? [];
  const departmentFit = myDepts.includes(department);

  if (!myDepts.length) {
    if (listingSkills.length === 0) {
      return { score: 50, matched, missing, listingSkills, department, departmentFit,
        breakdown: { department: 0, skills: 25, education: 15, location: 10 } };
    }
    const w = profile.skillWeights ?? {};
    const weighted = matched.reduce((a, s) => a + (w[s] ?? 1), 0);
    let score = (weighted / listingSkills.length) * 100;
    const titleSkills = extractSkills(listing.title);
    if (titleSkills.some((s) => userSet.has(s))) score = Math.min(100, score + 10);
    const rounded = Math.round(score);
    return { score: rounded, matched, missing, listingSkills, department, departmentFit,
      breakdown: { department: 0, skills: Math.round(rounded * 0.35), education: 0, location: 0 } };
  }

  const departmentPts = departmentFit ? 40 : 0;
  const wts = profile.skillWeights ?? {};
  const skillShare = listingSkills.length
    ? matched.reduce((a, s) => a + (wts[s] ?? 1), 0) / listingSkills.length : 0.5;
  const skillsPts = Math.round(skillShare * 35);
  const level = profile.level ?? 'any';
  const educationPts = level === 'any' ? 10 : eligibleFor(level, listing) ? 15 : 0;
  const mode = listing.workMode ?? workModeOf(listing);
  const city = listing.city ?? cityOf(listing.location, listing.remote);
  let locationPts = listing.india ? 6 : 2;
  if (profile.preferredWorkMode && profile.preferredWorkMode !== 'all') {
    locationPts = mode === profile.preferredWorkMode ? 10 : 3;
  }
  if (profile.preferredCity && profile.preferredCity !== 'all') {
    locationPts = city === profile.preferredCity ? 10 : Math.min(locationPts, 5);
  }
  const breakdown = {
    department: departmentPts, skills: skillsPts,
    education: educationPts, location: locationPts,
  };
  return {
    score: Math.min(100, departmentPts + skillsPts + educationPts + locationPts),
    matched, missing, listingSkills, department, departmentFit, breakdown,
  };
}

export interface Filters {
  query: string;
  location: 'india' | 'remote' | 'all';
  kind: 'intern' | 'entry' | 'all';
  department: 'all' | DepartmentId; // PRIMARY category (v4)
  category: string; // secondary skill refinement keyword
  paidOnly: boolean;
  freshDays: number; // 0 = any
  sort: 'match' | 'newest' | 'stipend' | 'deadline';
  company: string; // 'all' or exact company name
  city: string;    // 'all' or a cityOf bucket
  directOnly: boolean; // company-direct boards only
  education: 'all' | EducationLevel;
  workMode: 'all' | WorkMode;
  minStipend: number;   // ₹/month, 0 = any (unknown stipend excluded when >0)
  fresherOnly: boolean;
  maxDuration: number;  // months, 0 = any (unknown duration excluded when >0)
  state: string;        // v8: 'all' or an IndiaState (map tap filter)
}

export const DEFAULT_FILTERS: Filters = {
  query: '', location: 'india', kind: 'all', department: 'all', category: 'all',
  paidOnly: false, freshDays: 0, sort: 'match',
  company: 'all', city: 'all', directOnly: false,
  education: 'all', workMode: 'all', minStipend: 0, fresherOnly: false, maxDuration: 0, state: 'all',
};

export function applyFilters(
  listings: Listing[], filters: Filters, userSkills: string[], now = Date.now(),
  studentLevel: EducationLevel = 'any', myDepartments: DepartmentId[] = [],
  skillWeights: Record<string, number> = {},
): (Listing & { match: MatchResult })[] {
  const q = filters.query.trim().toLowerCase();
  const profile: MatchProfile = {
    departments: myDepartments, level: studentLevel,
    preferredWorkMode: filters.workMode, preferredCity: filters.city, skillWeights,
  };
  const scored = listings.map((l) => {
    const m = matchScore(l, userSkills, profile);
    // Legacy personalisation when no department profile: education boost.
    if (!myDepartments.length && studentLevel !== 'any' && eligibleFor(studentLevel, l)) {
      m.score = Math.min(100, m.score + 5);
    }
    return { ...l, department: m.department, match: m };
  });
  const out = scored.filter((l) => {
    if (filters.location === 'india' && !l.india) return false;
    if (filters.location === 'remote' && !l.remote) return false;
    if (filters.kind === 'intern' && l.kind !== 'intern') return false;
    if (filters.kind === 'entry' && l.kind === 'job') return false;
    if (filters.department && filters.department !== 'all' && departmentOf(l) !== filters.department) return false;
    if (filters.company !== 'all' && l.company !== filters.company) return false;
    if (filters.state && filters.state !== 'all' && stateOf(l.location) !== filters.state) return false;
    if (filters.city !== 'all' && (l.city ?? cityOf(l.location, l.remote)) !== filters.city) return false;
    if (filters.directOnly && !l.companyDirect) return false;
    if (filters.education !== 'all' && !eligibleFor(filters.education, l)) return false;
    if (filters.workMode !== 'all' && (l.workMode ?? workModeOf(l)) !== filters.workMode) return false;
    if (filters.minStipend > 0 && (l.salaryMonthlyInr ?? 0) < filters.minStipend) return false;
    if (filters.fresherOnly && !(l.fresherFriendly ?? isFresherFriendly(l))) return false;
    if (filters.maxDuration > 0) {
      const d = l.durationMonths ?? durationMonthsOf(`${l.title} ${l.description}`);
      if (d === null || d > filters.maxDuration) return false;
    }
    if (filters.category !== 'all' &&
        !`${l.title} ${l.tags.join(' ')}`.toLowerCase().includes(filters.category.toLowerCase())) return false;
    if (filters.paidOnly && !l.stipend) return false;
    if (filters.freshDays > 0) {
      if (!l.postedAt) return false;
      if (now - new Date(l.postedAt).getTime() > filters.freshDays * 86400000) return false;
    }
    if (q && fuzzyScore(q, `${l.title} ${l.company} ${l.location} ${l.tags.join(' ')} ${DEPARTMENT_LABELS[departmentOf(l)]}`) <= 0) return false;
    return true;
  });
  const posted = (l: Listing) => new Date(l.postedAt ?? 0).getTime() || 0;
  const deadline = (l: Listing) => {
    const d = daysUntil(l.deadline, now);
    return d === null || d < 0 ? Number.MAX_SAFE_INTEGER : d;
  };
  out.sort((a, b) => {
    // India-first ranking on every sort (user asked: mostly for India).
    const indiaFirst = Number(b.india) - Number(a.india);
    if (indiaFirst !== 0) return indiaFirst;
    if (q) { const fs = fuzzyScore(q, `${b.title} ${b.company} ${b.location}`) - fuzzyScore(q, `${a.title} ${a.company} ${a.location}`); if (fs !== 0 && filters.sort === 'match') return fs; }
    if (filters.sort === 'newest') return posted(b) - posted(a);
    if (filters.sort === 'stipend') {
      return (b.salaryMonthlyInr ?? -1) - (a.salaryMonthlyInr ?? -1) || b.match.score - a.match.score;
    }
    if (filters.sort === 'deadline') return deadline(a) - deadline(b) || b.match.score - a.match.score;
    return b.match.score - a.match.score || posted(b) - posted(a);
  });
  return out;
}

export function classifyKind(title: string, jobType = ''): Listing['kind'] {
  const t = `${title} ${jobType}`.toLowerCase();
  if (/\bintern(ship)?\b|praktik|trainee|apprentice/.test(t)) return 'intern';
  if (/junior|entry|fresher|graduate|associate|0-1|early career/.test(t)) return 'entry';
  return 'job';
}

/**
 * India-eligible — used for global job APIs. v10 tightened: broad APAC/Asia
 * no longer counts (Singapore/Tokyo roles inflated India counts). A location
 * qualifies only when it explicitly says India / worldwide / anywhere, or
 * names an Indian city/state/UT (incl. abbreviations like "Mumbai, MH").
 */
export function isIndia(location: string): boolean {
  return /\bindia\b|\bworldwide\b|\banywhere\b/i.test(location) || stateOf(location) !== null;
}

/** Strictly located in India — used for company career boards. */
export function isIndiaLocation(location: string): boolean {
  return /\bindia\b/i.test(location) || stateOf(location) !== null;
}

/** Selecting a state clears any stale city filter (and vice versa). */
export function withStateFilter(filters: Filters, state: string): Filters {
  return { ...filters, state, city: 'all' };
}
export function withCityFilter(filters: Filters, city: string): Filters {
  return { ...filters, city, state: 'all' };
}

export const CITIES = ['Bengaluru', 'Mumbai', 'Pune', 'Hyderabad', 'Delhi NCR', 'Chennai', 'Kolkata', 'Ahmedabad', 'Remote', 'Other'] as const;

/** Normalise a free-text location into one city bucket for filtering. */
export function cityOf(location: string, remote = false): string {
  const l = location.toLowerCase();
  if (/bengaluru|bangalore/.test(l)) return 'Bengaluru';
  if (/mumbai|navi mumbai|thane/.test(l)) return 'Mumbai';
  if (/\bpune\b/.test(l)) return 'Pune';
  if (/hyderabad|secunderabad/.test(l)) return 'Hyderabad';
  if (/delhi|gurugram|gurgaon|noida|ghaziabad|faridabad/.test(l)) return 'Delhi NCR';
  if (/chennai/.test(l)) return 'Chennai';
  if (/kolkata/.test(l)) return 'Kolkata';
  if (/ahmedabad|gandhinagar/.test(l)) return 'Ahmedabad';
  if (remote || /remote|worldwide|anywhere/.test(l)) return 'Remote';
  return 'Other';
}

export function daysUntil(iso: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return null;
  return Math.ceil((d - now) / 86400000);
}

/** Posted within the last 24 hours. */
export function isNewToday(postedAt: string | null, now = Date.now()): boolean {
  if (!postedAt) return false;
  const t = new Date(postedAt).getTime();
  return !Number.isNaN(t) && now - t >= -3600000 && now - t <= 86400000;
}

/** Listings closing within `days`, soonest first. Past deadlines excluded. */
export function closingSoon(listings: Listing[], days = 7, now = Date.now()): Listing[] {
  return listings
    .map((l) => ({ l, d: daysUntil(l.deadline, now) }))
    .filter((x): x is { l: Listing; d: number } => x.d !== null && x.d >= 0 && x.d <= days)
    .sort((a, b) => a.d - b.d)
    .map((x) => x.l);
}

export function sourceCounts(listings: Listing[]): { source: string; count: number; direct: boolean }[] {
  const map = new Map<string, { source: string; count: number; direct: boolean }>();
  for (const l of listings) {
    const cur = map.get(l.source) ?? { source: l.source, count: 0, direct: !!l.companyDirect };
    cur.count += 1;
    map.set(l.source, cur);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

export function companyCounts(listings: Listing[]): { company: string; count: number; direct: boolean }[] {
  const map = new Map<string, { company: string; count: number; direct: boolean }>();
  for (const l of listings) {
    const cur = map.get(l.company) ?? { company: l.company, count: 0, direct: false };
    cur.count += 1;
    if (l.companyDirect) cur.direct = true;
    map.set(l.company, cur);
  }
  return [...map.values()].sort((a, b) =>
    Number(b.direct) - Number(a.direct) || b.count - a.count);
}

export function cityCounts(listings: Listing[]): { city: string; count: number }[] {
  const map = new Map<string, number>();
  for (const l of listings) {
    const c = l.city ?? cityOf(l.location, l.remote);
    map.set(c, (map.get(c) ?? 0) + 1);
  }
  return CITIES.filter((c) => map.has(c)).map((c) => ({ city: c, count: map.get(c)! }));
}

/**
 * Approx monthly INR value of a published stipend/salary string, for SORTING
 * only (the UI always displays the original string). Handles ₹/$/€/£,
 * k / lakh / LPA notation and month/year periods. Null when unparseable.
 */
export function parseStipendMonthlyInr(stipend: string | null): number | null {
  if (!stipend) return null;
  const s = stipend.toLowerCase().replace(/,/g, '');
  const rate = /₹|\brs\.?\b|\binr\b/.test(s) ? 1
    : /\$|\busd\b/.test(s) ? 83
    : /€|\beur\b/.test(s) ? 90
    : /£|\bgbp\b/.test(s) ? 105
    : 1;
  // Range like 25000-40000 or $50k-$80k: use the midpoint of the first two numbers.
  const nums = [...s.matchAll(/(\d+(?:\.\d+)?)\s*(k|lakh|lac|lpa)?/g)]
    .map((m) => {
      let n = parseFloat(m[1]);
      if (m[2] === 'k') n *= 1000;
      if (m[2] === 'lakh' || m[2] === 'lac' || m[2] === 'lpa') n *= 100000;
      return n;
    })
    .filter((n) => n >= 100);
  if (!nums.length) return null;
  let value = nums.length >= 2 && nums[1] > nums[0] ? (nums[0] + nums[1]) / 2 : nums[0];
  const perYear = /\/\s*(year|yr|annum)|per year|annual|lpa/.test(s) || value >= 300000;
  if (perYear) value /= 12;
  return Math.round(value * rate);
}

export function computeStats(listings: Listing[], userSkills: string[], now = Date.now(), profile: MatchProfile = {}) {
  const india = listings.filter((l) => l.india).length;
  const interns = listings.filter((l) => l.kind === 'intern').length;
  const companyDirect = listings.filter((l) => l.companyDirect).length;
  const newToday = listings.filter((l) => isNewToday(l.postedAt, now)).length;
  const scores = listings.map((l) => matchScore(l, userSkills, profile).score);
  const avgMatch = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const deadlinesThisWeek = closingSoon(listings, 7, now).length;
  const sources = sourceCounts(listings);
  const studentTagged = listings.filter((l) => (l.education ?? inferEducation(l)).length > 0).length;
  const educationCounts = (Object.keys(EDUCATION_LABELS) as EducationLevel[])
    .map((level) => ({ level, count: listings.filter((l) => eligibleFor(level, l)).length }));
  const departments = departmentCounts(listings);
  return {
    total: listings.length, india, interns, companyDirect, newToday,
    avgMatch, deadlinesThisWeek, sources, studentTagged, educationCounts, departments,
  };
}

export function alertMatches(rule: AlertRule, listings: Listing[], userSkills: string[], profile: MatchProfile = {}): Listing[] {
  const kw = rule.keyword.trim().toLowerCase();
  return listings.filter((l) => {
    if (rule.location === 'india' && !l.india) return false;
    if (rule.location === 'remote' && !l.remote) return false;
    if (kw && !`${l.title} ${l.company} ${l.tags.join(' ')}`.toLowerCase().includes(kw)) return false;
    return matchScore(l, userSkills, profile).score >= rule.minMatch;
  });
}

/**
 * Dedupe by company+title+city. Company-direct postings win over the same
 * role reposted on a global board (apply link goes straight to the company).
 */
export function dedupeListings(listings: Listing[]): Listing[] {
  const sorted = [...listings].sort((a, b) => Number(b.companyDirect ?? false) - Number(a.companyDirect ?? false));
  const seen = new Set<string>(); const out: Listing[] = [];
  for (const l of sorted) {
    const k = `${l.company.toLowerCase()}|${l.title.toLowerCase()}|${l.city ?? cityOf(l.location, l.remote)}`;
    if (!seen.has(k)) { seen.add(k); out.push(l); }
  }
  return out;
}

// ---- Sharing + export ----
export function shareText(l: Listing): string {
  return `${l.title} at ${l.company} (${l.location})${l.stipend ? ` · ${l.stipend}` : ''} — via InternshipRadar India: ${l.url}`;
}
export function whatsAppShareUrl(l: Listing): string {
  return `https://wa.me/?text=${encodeURIComponent(shareText(l))}`;
}

const csvCell = (v: string) => `"${v.replace(/"/g, '""')}"`;
export function trackedToCsv(items: TrackedItem[], byId: Map<string, Listing>): string {
  const rows = [['Title', 'Company', 'Location', 'Stipend', 'Stage', 'Notes', 'Added', 'Apply URL']];
  for (const t of items) {
    const l = byId.get(t.listingId);
    rows.push([
      l?.title ?? t.listingId, l?.company ?? '', l?.location ?? '', l?.stipend ?? '',
      t.stage, t.notes, t.addedAt.slice(0, 10), l?.url ?? '',
    ]);
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\n');
}

// ---- Cache freshness (1h) ----
export const CACHE_TTL_MS = 3600000;
export function isCacheFresh(savedAt: number | null, now = Date.now(), ttl = CACHE_TTL_MS): boolean {
  return savedAt !== null && now - savedAt >= 0 && now - savedAt < ttl;
}

// ---- Tracker (pure transitions; persistence lives in the UI layer) ----
export function upsertTracked(items: TrackedItem[], listingId: string, stage: Stage, now = new Date()): TrackedItem[] {
  const iso = now.toISOString();
  const existing = items.find((i) => i.listingId === listingId);
  if (existing) {
    return items.map((i) => i.listingId === listingId ? {
      ...i, stage, updatedAt: iso,
      stageHistory: stage === i.stage ? i.stageHistory
        : [...(i.stageHistory ?? [{ stage: i.stage, at: i.addedAt }]), { stage, at: iso }],
      appliedAt: stage === 'Applied' && !i.appliedAt ? iso : i.appliedAt,
      offerAt: stage === 'Offer' && !i.offerAt ? iso : i.offerAt,
    } : i);
  }
  return [...items, { listingId, stage, notes: '', addedAt: iso, updatedAt: iso,
    stageHistory: [{ stage, at: iso }],
    appliedAt: stage === 'Applied' ? iso : undefined, offerAt: stage === 'Offer' ? iso : undefined }];
}

export function removeTracked(items: TrackedItem[], listingId: string): TrackedItem[] {
  return items.filter((i) => i.listingId !== listingId);
}

export function setNotes(items: TrackedItem[], listingId: string, notes: string, now = new Date()): TrackedItem[] {
  return items.map((i) => i.listingId === listingId ? { ...i, notes, updatedAt: now.toISOString() } : i);
}

export function stripHtml(html: string): string {
  return (html ?? '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

// ---- v3: India student layer (education, work mode, duration, fresher) ----
// Eligibility is INFERRED from posting keywords — sources rarely publish a
// structured education field. UI must label it "eligibility: inferred".

const EDU_RANK: Record<EducationLevel, number> = { any: 0, '12th': 1, diploma: 2, degree: 3, pg: 4 };

export function inferEducation(l: Pick<Listing, 'title' | 'description' | 'tags' | 'kind'>): EducationLevel[] {
  const t = `${l.title} ${l.tags.join(' ')} ${l.description}`.toLowerCase();
  const levels: EducationLevel[] = [];
  if (/\b(m\.?tech|mba|m\.?sc|mca|ph\.?d|postgraduate|post-graduate|master'?s)\b/.test(t)) levels.push('pg');
  if (/\b(b\.?tech|b\.?e\.?\b|bca|b\.?sc|bba|b\.?com|bachelor'?s|undergraduate|degree in|graduate in)\b/.test(t)) levels.push('degree');
  if (/\b(diploma|polytechnic|\biti\b)\b/.test(t)) levels.push('diploma');
  if (/\b(12th|class 12|hsc|higher secondary|intermediate pass)\b/.test(t)) levels.push('12th');
  if (levels.length) return levels;
  // No education stated: internships/entry roles are open to any student
  // (Internshala: no age/degree restriction to apply); senior jobs are not tagged.
  return l.kind === 'job' ? [] : ['any'];
}

/** A student is eligible if their level meets the listing's minimum inferred level. */
export function eligibleFor(level: EducationLevel, l: Listing): boolean {
  const levels = l.education ?? inferEducation(l);
  if (!levels.length) return false;
  const minRank = Math.min(...levels.map((x) => EDU_RANK[x]));
  return EDU_RANK[level] >= minRank;
}

export function workModeOf(l: Pick<Listing, 'location' | 'remote' | 'description'>): WorkMode {
  const t = `${l.location} ${l.description.slice(0, 300)}`.toLowerCase();
  if (/hybrid/.test(t)) return 'hybrid';
  if (l.remote || /remote|work from home|wfh/.test(t)) return 'remote';
  return 'onsite';
}

/** Duration in months parsed from text like "6 months", "3-6 months", "1 year", "8 weeks". */
export function durationMonthsOf(text: string): number | null {
  const t = text.toLowerCase();
  const range = t.match(/(\d+)\s*[-–]\s*(\d+)\s*(months?|weeks?|years?)/);
  const single = t.match(/(?:duration[^0-9]{0,20})?(\d+)\s*(months?|weeks?|years?)/);
  const m = range ?? single;
  if (!m) return null;
  const nums = range ? [Number(m[1]), Number(m[2])] : [Number(m[1])];
  const unit = range ? m[3] : m[2];
  let months = Math.max(...nums);
  if (/week/.test(unit)) months = Math.round((months / 4.33) * 10) / 10;
  if (/year/.test(unit)) months *= 12;
  return months > 0 && months <= 36 ? months : null;
}

export function isFresherFriendly(l: Pick<Listing, 'title' | 'description' | 'kind'>): boolean {
  const t = `${l.title} ${l.description}`.toLowerCase();
  if (/\bsenior\b|\blead\b|\bprincipal\b|5\+?\s*years|7\+?\s*years/.test(t)) return false;
  if (l.kind === 'intern' || l.kind === 'entry') return true;
  return /fresher|0\s*[-–]\s*1\s*years?|no experience|students? (welcome|can apply)|recent graduate/.test(t);
}

/** Fill all derived v3 fields (called by sources.finish). */
export function enrichListing(l: Listing): Listing {
  return {
    ...l,
    department: l.department ?? inferDepartment(l),
    education: l.education ?? inferEducation(l),
    workMode: l.workMode ?? workModeOf(l),
    durationMonths: l.durationMonths ?? durationMonthsOf(`${l.title} ${l.tags.join(' ')} ${l.description}`),
    fresherFriendly: l.fresherFriendly ?? isFresherFriendly(l),
  };
}

export type DeadlineUrgency = 'overdue' | 'today' | 'urgent' | 'soon' | 'ok';
export function deadlineUrgency(deadline: string | null, now = Date.now()): DeadlineUrgency | null {
  const d = daysUntil(deadline, now);
  if (d === null) return null;
  if (d < 0) return 'overdue';
  if (d === 0) return 'today';
  if (d <= 3) return 'urgent';
  if (d <= 7) return 'soon';
  return 'ok';
}

// ---- v3: auto-update / new-offer detection ----
export function diffNewListings(previousIds: string[], listings: Listing[]): Listing[] {
  const prev = new Set(previousIds);
  return listings.filter((l) => !prev.has(l.id));
}
export function newSinceLastVisit(listings: Listing[], lastVisitAt: number | null): Listing[] {
  if (!lastVisitAt) return [];
  return listings.filter((l) => l.postedAt && new Date(l.postedAt).getTime() > lastVisitAt);
}
export const AUTO_REFRESH_MS = 30 * 60 * 1000;
export function shouldAutoRefresh(lastCheckedAt: number | null, now = Date.now()): boolean {
  return lastCheckedAt === null || now - lastCheckedAt >= AUTO_REFRESH_MS;
}

// ---- v3: saved searches, compare, checklist, skill-gap roadmap ----
export interface SavedSearch { id: string; name: string; filters: Filters; createdAt: string; pinned?: boolean }
export function makeSavedSearch(filters: Filters, name?: string, now = new Date()): SavedSearch {
  const parts = [filters.department && filters.department !== 'all' ? DEPARTMENT_LABELS[filters.department] : '',
    filters.query, filters.location === 'india' ? 'India' : filters.location,
    filters.kind !== 'all' ? filters.kind : '', filters.education !== 'all' ? EDUCATION_LABELS[filters.education] : '',
    filters.city !== 'all' ? filters.city : ''].filter(Boolean);
  return { id: String(now.getTime()), name: name?.trim() || parts.join(' · ') || 'My search', filters, createdAt: now.toISOString() };
}

export const CHECKLIST_ITEMS = [
  'Read full posting & eligibility', 'Tailor resume to this role', 'Write cover note / answers',
  'Apply on official link', 'Note deadline & follow-up date', 'Prepare for interview / task',
] as const;
export function toggleChecklist(done: boolean[], index: number): boolean[] {
  return CHECKLIST_ITEMS.map((_, i) => (i === index ? !done[i] : !!done[i]));
}
export function checklistProgress(done: boolean[]): number {
  return Math.round((done.filter(Boolean).length / CHECKLIST_ITEMS.length) * 100);
}

export interface CompareRow { label: string; values: string[] }
export function compareListings(listings: Listing[], userSkills: string[], profile: MatchProfile = {}): CompareRow[] {
  const cell = (fn: (l: Listing) => string) => listings.map(fn);
  return [
    { label: 'Role', values: cell((l) => l.title) },
    { label: 'Company', values: cell((l) => l.company) },
    { label: 'Department (inferred)', values: cell((l) => DEPARTMENT_LABELS[departmentOf(l)]) },
    { label: 'Location', values: cell((l) => l.location) },
    { label: 'Work mode', values: cell((l) => (l.workMode ?? workModeOf(l)).toUpperCase()) },
    { label: 'Stipend (as published)', values: cell((l) => l.stipend ?? 'Not listed') },
    { label: 'Duration', values: cell((l) => {
      const d = l.durationMonths ?? durationMonthsOf(`${l.title} ${l.description}`);
      return d ? `${d} months` : 'Not stated';
    }) },
    { label: 'Eligibility (inferred)', values: cell((l) =>
      (l.education ?? inferEducation(l)).map((e) => EDUCATION_LABELS[e]).join(', ') || 'Not stated') },
    { label: 'Match', values: cell((l) => `${matchScore(l, userSkills, profile).score}%`) },
    { label: 'Deadline', values: cell((l) => l.deadline ? new Date(l.deadline).toLocaleDateString('en-IN') : 'Not listed') },
    { label: 'Source', values: cell((l) => l.companyDirect ? `${l.source} (company-direct)` : l.source) },
  ];
}

/** Missing skills ranked by how many of the given listings ask for them. */
export function skillGapRoadmap(
  listings: Listing[], userSkills: string[], limit = 8,
): { skill: string; count: number; share: number }[] {
  const counts = new Map<string, number>();
  for (const l of listings) {
    for (const s of matchScore(l, userSkills).missing) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([skill, count]) => ({ skill, count, share: listings.length ? Math.round((count / listings.length) * 100) : 0 }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

// ---- v6: Dashboard analytics (all computed from real listings) ----
export interface BarSlice { label: string; count: number; sub?: string }
export interface DashboardData {
  kpis: { total:number; india:number; interns:number; entry:number; newToday:number;
    closingSoon:number; avgStipendInr:number|null; stipendKnown:number; sourcesLive:number;
    companyDirect:number; fresherFriendly:number; wfhShare:number; studentTagged:number };
  byDepartment: BarSlice[]; byCity: BarSlice[];
  educationSplit: { level: EducationLevel; label: string; count: number }[];
  workModeSplit: { mode: WorkMode; label: string; count: number }[];
  stipendHistogram: { bucket: string; count: number }[];
  postedTrend: { date: string; count: number }[];
  sourceContribution: BarSlice[];
  topCompanies: { company: string; count: number; direct: boolean; internCount: number }[];
  hottestDepartments: { id: DepartmentId; label: string; icon: string; newThisWeek: number; total: number }[];
  matchDistribution: { bucket: string; count: number }[];
  topMatches: (Listing & { match: MatchResult })[];
  funnel: { stage: Stage; count: number }[];
  checklistAvg: number; skillGaps: { skill:string; count:number; share:number }[];
}
const DAY=86400000;
export function stipendHistogram(listings: Listing[]): {bucket:string;count:number}[] {
  const buckets=[{bucket:'<₹5k',min:0,max:5000},{bucket:'₹5–10k',min:5000,max:10000},
    {bucket:'₹10–20k',min:10000,max:20000},{bucket:'₹20–40k',min:20000,max:40000},
    {bucket:'₹40–75k',min:40000,max:75000},{bucket:'₹75k+',min:75000,max:Infinity}];
  return buckets.map(b=>({bucket:b.bucket,count:listings.filter(l=>{
    const v=l.salaryMonthlyInr??parseStipendMonthlyInr(l.stipend);
    return v!==null&&v>=b.min&&v<b.max;}).length}));
}
export function postedTrend(listings: Listing[], days=30, now=Date.now()): {date:string;count:number}[] {
  const out:{date:string;count:number}[]=[];
  for(let i=days-1;i>=0;i--){const d=new Date(now-i*DAY);const key=d.toISOString().slice(0,10);
    out.push({date:key,count:listings.filter(l=>l.postedAt&&l.postedAt.slice(0,10)===key).length});}
  return out;
}
export function computeDashboard(
  listings: Listing[], userSkills: string[], profile: MatchProfile = {},
  tracked: TrackedItem[] = [], checklists: Record<string,boolean[]> = {},
  now = Date.now(),
): DashboardData {
  const stipends=listings.map(l=>l.salaryMonthlyInr??parseStipendMonthlyInr(l.stipend))
    .filter((v):v is number=>v!==null&&v>0&&v<=500000);
  const scored=listings.map(l=>({...l,match:matchScore(l,userSkills,profile)}))
    .sort((a,b)=>Number(b.india)-Number(a.india)||b.match.score-a.match.score);
  const matchBuckets=[{bucket:'0–24%',min:0,max:25},{bucket:'25–49%',min:25,max:50},
    {bucket:'50–74%',min:50,max:75},{bucket:'75–89%',min:75,max:90},{bucket:'90–100%',min:90,max:101}];
  const weekAgo=now-7*DAY;
  const deptNew=new Map<DepartmentId,number>();
  for(const l of listings){if(l.postedAt&&new Date(l.postedAt).getTime()>=weekAgo)
    deptNew.set(departmentOf(l),(deptNew.get(departmentOf(l))??0)+1);}
  const checklistVals=tracked.map(t=>checklistProgress(checklists[t.listingId]??[]));
  const companyMap=new Map<string,{company:string;count:number;direct:boolean;internCount:number}>();
  for(const l of listings){const c=companyMap.get(l.company)??{company:l.company,count:0,direct:false,internCount:0};
    c.count++; if(l.companyDirect)c.direct=true; if(l.kind==='intern')c.internCount++; companyMap.set(l.company,c);}
  return {
    kpis:{ total:listings.length, india:listings.filter(l=>l.india).length,
      interns:listings.filter(l=>l.kind==='intern').length,
      entry:listings.filter(l=>l.kind==='entry').length,
      newToday:listings.filter(l=>isNewToday(l.postedAt,now)).length,
      closingSoon:closingSoon(listings,7,now).length,
      avgStipendInr:stipends.length?Math.round(stipends.reduce((a,b)=>a+b,0)/stipends.length):null,
      stipendKnown:stipends.length, sourcesLive:new Set(listings.map(l=>l.source)).size,
      companyDirect:listings.filter(l=>l.companyDirect).length,
      fresherFriendly:listings.filter(l=>l.fresherFriendly??isFresherFriendly(l)).length,
      wfhShare:listings.length?Math.round(listings.filter(l=>(l.workMode??workModeOf(l))==='remote').length/listings.length*100):0,
      studentTagged:listings.filter(l=>(l.education??inferEducation(l)).length>0).length },
    byDepartment:departmentCounts(listings).map(d=>({label:`${d.icon} ${d.label}`,count:d.count,sub:`${d.indiaCount} India · ${d.internCount} intern`})),
    byCity:cityCounts(listings).map(c=>({label:c.city,count:c.count})).sort((a,b)=>b.count-a.count),
    educationSplit:(['12th','diploma','degree','pg'] as EducationLevel[])
      .map(level=>({level,label:EDUCATION_LABELS[level],count:listings.filter(l=>eligibleFor(level,l)).length})),
    workModeSplit:(['remote','hybrid','onsite'] as WorkMode[]).map(mode=>({mode,
      label:mode==='remote'?'Work from home':mode==='hybrid'?'Hybrid':'On-site',
      count:listings.filter(l=>(l.workMode??workModeOf(l))===mode).length})),
    stipendHistogram:stipendHistogram(listings),
    postedTrend:postedTrend(listings,30,now),
    sourceContribution:sourceCounts(listings).slice(0,12)
      .map(s=>({label:s.source,count:s.count,sub:s.direct?'company-direct':'job board'})),
    topCompanies:[...companyMap.values()].sort((a,b)=>b.count-a.count).slice(0,10),
    hottestDepartments:DEPARTMENTS.filter(d=>d.id!=='other').map(d=>({id:d.id,label:d.label,icon:d.icon,
      newThisWeek:deptNew.get(d.id)??0,total:listings.filter(l=>departmentOf(l)===d.id).length}))
      .sort((a,b)=>b.newThisWeek-a.newThisWeek).slice(0,6),
    matchDistribution:matchBuckets.map(b=>({bucket:b.bucket,
      count:scored.filter(l=>l.match.score>=b.min&&l.match.score<b.max).length})),
    topMatches:scored.slice(0,10),
    funnel:STAGES.map(stage=>({stage,count:tracked.filter(t=>t.stage===stage).length})),
    checklistAvg:checklistVals.length?Math.round(checklistVals.reduce((a,b)=>a+b,0)/checklistVals.length):0,
    skillGaps:skillGapRoadmap(scored.slice(0,40),userSkills,5),
  };
}


// ---- v8: fuzzy typo-tolerant search ----
/** Levenshtein edit distance (bounded inputs). */
export function editDistance(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}
function isSubsequence(needle: string, hay: string): boolean {
  let i = 0;
  for (const ch of hay) if (ch === needle[i]) i++;
  return i >= needle.length;
}
/**
 * Score query vs text: exact substring > word-prefix > subsequence >
 * small edit distance per query token (typos like "markting", "banglore").
 * 0 = no match. Every query token must match somehow.
 */
const FUZZY_ALIASES: Record<string, string> = {
  bangalore: 'bengaluru', banglore: 'bengaluru', gurgaon: 'gurugram',
  bombay: 'mumbai', madras: 'chennai', calcutta: 'kolkata', poona: 'pune',
};
const normFuzzy = (s: string) => s.toLowerCase().replace(/[a-z]+/g, (w) => FUZZY_ALIASES[w] ?? w);
export function fuzzyScore(query: string, text: string): number {
  const q = normFuzzy(query.trim()); const t = normFuzzy(text);
  if (!q) return 1;
  if (t.includes(q)) return 100 - Math.min(40, t.indexOf(q));
  const words = t.split(/[^a-z0-9+#.]+/).filter(Boolean);
  let total = 0;
  for (const token of q.split(/\s+/).filter(Boolean)) {
    let best = 0;
    for (const w of words) {
      if (w === token) best = Math.max(best, 50);
      else if (w.startsWith(token) || token.startsWith(w)) best = Math.max(best, 40);
      else if (token.length >= 3 && isSubsequence(token, w)) best = Math.max(best, 22);
      else if (token.length >= 4) {
        const d = editDistance(token, w.slice(0, token.length + 2));
        const allowed = token.length <= 5 ? 1 : 2;
        if (d <= allowed) best = Math.max(best, 34 - d * 8);
      }
    }
    if (best === 0) return 0;
    total += best;
  }
  return total;
}

// ---- v8: India state mapping (city -> state, for map choropleth) ----
export const CITY_TO_STATE: Record<string, string> = {
  bengaluru: 'Karnataka', bangalore: 'Karnataka', mysuru: 'Karnataka', mysore: 'Karnataka',
  mangaluru: 'Karnataka', hubballi: 'Karnataka',
  mumbai: 'Maharashtra', pune: 'Maharashtra', nagpur: 'Maharashtra', nashik: 'Maharashtra',
  thane: 'Maharashtra', 'navi mumbai': 'Maharashtra', aurangabad: 'Maharashtra',
  delhi: 'Delhi', 'new delhi': 'Delhi',
  gurugram: 'Haryana', gurgaon: 'Haryana', faridabad: 'Haryana',
  noida: 'Uttar Pradesh', ghaziabad: 'Uttar Pradesh', lucknow: 'Uttar Pradesh',
  kanpur: 'Uttar Pradesh', varanasi: 'Uttar Pradesh', agra: 'Uttar Pradesh', meerut: 'Uttar Pradesh',
  hyderabad: 'Telangana', secunderabad: 'Telangana', warangal: 'Telangana',
  chennai: 'Tamil Nadu', coimbatore: 'Tamil Nadu', madurai: 'Tamil Nadu', trichy: 'Tamil Nadu', salem: 'Tamil Nadu',
  kolkata: 'West Bengal', howrah: 'West Bengal', durgapur: 'West Bengal', siliguri: 'West Bengal',
  ahmedabad: 'Gujarat', surat: 'Gujarat', vadodara: 'Gujarat', rajkot: 'Gujarat', gandhinagar: 'Gujarat',
  jaipur: 'Rajasthan', jodhpur: 'Rajasthan', udaipur: 'Rajasthan', kota: 'Rajasthan',
  kochi: 'Kerala', cochin: 'Kerala', thiruvananthapuram: 'Kerala', trivandrum: 'Kerala', kozhikode: 'Kerala',
  indore: 'Madhya Pradesh', bhopal: 'Madhya Pradesh', jabalpur: 'Madhya Pradesh', gwalior: 'Madhya Pradesh',
  chandigarh: 'Chandigarh', mohali: 'Punjab', ludhiana: 'Punjab', amritsar: 'Punjab', jalandhar: 'Punjab',
  bhubaneswar: 'Odisha', cuttack: 'Odisha',
  visakhapatnam: 'Andhra Pradesh', vizag: 'Andhra Pradesh', vijayawada: 'Andhra Pradesh', guntur: 'Andhra Pradesh',
  patna: 'Bihar', gaya: 'Bihar',
  ranchi: 'Jharkhand', jamshedpur: 'Jharkhand', dhanbad: 'Jharkhand',
  guwahati: 'Assam', dehradun: 'Uttarakhand', haridwar: 'Uttarakhand',
  raipur: 'Chhattisgarh', goa: 'Goa', panaji: 'Goa',
  shimla: 'Himachal Pradesh', jammu: 'Jammu & Kashmir', srinagar: 'Jammu & Kashmir',
  imphal: 'Manipur', shillong: 'Meghalaya', agartala: 'Tripura', aizawl: 'Mizoram',
  kohima: 'Nagaland', itanagar: 'Arunachal Pradesh', gangtok: 'Sikkim', puducherry: 'Puducherry',
  leh: 'Ladakh', kargil: 'Ladakh',
  'port blair': 'Andaman & Nicobar Islands', 'sri vijaya puram': 'Andaman & Nicobar Islands',
  kavaratti: 'Lakshadweep',
  silvassa: 'Dadra & Nagar Haveli and Daman & Diu', daman: 'Dadra & Nagar Haveli and Daman & Diu',
  diu: 'Dadra & Nagar Haveli and Daman & Diu',
  dispur: 'Assam', amaravati: 'Andhra Pradesh', 'new raipur': 'Chhattisgarh',
};
export const INDIA_STATES = [
  'Jammu & Kashmir','Ladakh','Himachal Pradesh','Punjab','Chandigarh','Uttarakhand','Haryana','Delhi',
  'Rajasthan','Uttar Pradesh','Bihar','Sikkim','Arunachal Pradesh','Assam','Nagaland','Manipur',
  'Mizoram','Tripura','Meghalaya','West Bengal','Jharkhand','Odisha','Chhattisgarh',
  'Madhya Pradesh','Gujarat','Dadra & Nagar Haveli and Daman & Diu','Maharashtra','Goa','Karnataka','Kerala','Tamil Nadu',
  'Puducherry','Andhra Pradesh','Telangana','Andaman & Nicobar Islands','Lakshadweep',
] as const;
export type IndiaState = typeof INDIA_STATES[number];
/** 2-3 letter codes shown on the geographic map (36 states & UTs). */
export const STATE_CODES: Record<IndiaState, string> = {
  'Jammu & Kashmir': 'J&K', Ladakh: 'LA', 'Himachal Pradesh': 'HP', Punjab: 'PB',
  Chandigarh: 'CH', Uttarakhand: 'UK', Haryana: 'HR', Delhi: 'DL', Rajasthan: 'RJ',
  'Uttar Pradesh': 'UP', Bihar: 'BR', Sikkim: 'SK', 'Arunachal Pradesh': 'AR',
  Assam: 'AS', Nagaland: 'NL', Manipur: 'MN', Mizoram: 'MZ', Tripura: 'TR',
  Meghalaya: 'ML', 'West Bengal': 'WB', Jharkhand: 'JH', Odisha: 'OD',
  Chhattisgarh: 'CG', 'Madhya Pradesh': 'MP', Gujarat: 'GJ',
  'Dadra & Nagar Haveli and Daman & Diu': 'DNH', Maharashtra: 'MH', Goa: 'GA',
  Karnataka: 'KA', Kerala: 'KL', 'Tamil Nadu': 'TN', Puducherry: 'PY',
  'Andhra Pradesh': 'AP', Telangana: 'TS', 'Andaman & Nicobar Islands': 'AN',
  Lakshadweep: 'LD',
};
/** Common postal abbreviations, matched case-sensitively with word boundaries
 *  ("Mumbai, MH" -> Maharashtra; lowercase "up"/"ap" words never match). */
export const STATE_ABBREVIATIONS: Record<string, IndiaState> = {
  MH: 'Maharashtra', KA: 'Karnataka', TN: 'Tamil Nadu', DL: 'Delhi',
  UP: 'Uttar Pradesh', WB: 'West Bengal', GJ: 'Gujarat', RJ: 'Rajasthan',
  AP: 'Andhra Pradesh', TS: 'Telangana', KL: 'Kerala', HR: 'Haryana',
  PB: 'Punjab', MP: 'Madhya Pradesh', HP: 'Himachal Pradesh', UK: 'Uttarakhand',
  BR: 'Bihar', JH: 'Jharkhand', OD: 'Odisha', CG: 'Chhattisgarh', AS: 'Assam',
  GA: 'Goa', CH: 'Chandigarh', PY: 'Puducherry', AR: 'Arunachal Pradesh',
  MN: 'Manipur', ML: 'Meghalaya', MZ: 'Mizoram', NL: 'Nagaland', TR: 'Tripura',
  SK: 'Sikkim', LA: 'Ladakh', LD: 'Lakshadweep', AN: 'Andaman & Nicobar Islands',
};
const escRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** State for a free-text location, or null (remote / unknown / outside India). */
export function stateOf(location: string): IndiaState | null {
  const l = ` ${location.toLowerCase()} `;
  // Longest city key first so "navi mumbai" wins over "mumbai".
  for (const city of Object.keys(CITY_TO_STATE).sort((a, b) => b.length - a.length)) {
    if (new RegExp(`(^|[^a-z])${escRe(city)}([^a-z]|$)`).test(l)) return CITY_TO_STATE[city] as IndiaState;
  }
  for (const st of [...INDIA_STATES].sort((a, b) => b.length - a.length)) {
    if (l.includes(st.toLowerCase())) return st;
  }
  // Andaman variants sources actually publish.
  if (/andaman|nicobar/.test(l)) return 'Andaman & Nicobar Islands';
  if (/dadra|nagar haveli|daman and diu|daman & diu/.test(l)) return 'Dadra & Nagar Haveli and Daman & Diu';
  for (const [abbr, st] of Object.entries(STATE_ABBREVIATIONS)) {
    if (new RegExp(`(?<![A-Za-z])${abbr}(?![A-Za-z])`).test(location)) return st;
  }
  return null;
}
/** Real listing counts per state (only states with listings, desc). */
export interface StateCount { state: IndiaState; count: number; internCount: number; directCount: number }
export function stateCounts(listings: Listing[]): StateCount[] {
  const map = new Map<IndiaState, StateCount>();
  for (const l of listings) {
    const st = stateOf(l.location);
    if (!st) continue;
    const cur = map.get(st) ?? { state: st, count: 0, internCount: 0, directCount: 0 };
    cur.count++;
    if (l.kind === 'intern') cur.internCount++;
    if (l.companyDirect) cur.directCount++;
    map.set(st, cur);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

export interface StateInspector {
  state: IndiaState; total: number; internships: number; companyDirect: number;
  cities: { city: string; count: number }[]; // cityOf buckets, click-to-filter safe
  topCompanies: { company: string; count: number }[];
}
/** Live breakdown for the map inspector panel. */
export function stateInspector(listings: Listing[], state: IndiaState): StateInspector {
  const rows = listings.filter((l) => stateOf(l.location) === state);
  const cityMap = new Map<string, number>();
  const compMap = new Map<string, number>();
  for (const l of rows) {
    const c = l.city ?? cityOf(l.location, l.remote);
    if (c !== 'Remote' && c !== 'Other') cityMap.set(c, (cityMap.get(c) ?? 0) + 1);
    compMap.set(l.company, (compMap.get(l.company) ?? 0) + 1);
  }
  return {
    state, total: rows.length,
    internships: rows.filter((l) => l.kind === 'intern').length,
    companyDirect: rows.filter((l) => l.companyDirect).length,
    cities: [...cityMap.entries()].map(([city, count]) => ({ city, count }))
      .sort((a, b) => b.count - a.count).slice(0, 6),
    topCompanies: [...compMap.entries()].map(([company, count]) => ({ company, count }))
      .sort((a, b) => b.count - a.count).slice(0, 4),
  };
}
