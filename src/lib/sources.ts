// Live data sources — public APIs that need no key and permit reuse with attribution.
// v2 adds company-direct career boards (Greenhouse / Lever / Ashby / SmartRecruiters)
// for Indian companies. Every board below was verified live on 2026-12-22:
// HTTP 200, Access-Control-Allow-Origin: *, real postings returned.
// Boards that failed verification are NOT included (see README for the excluded list).
// Each listing keeps its source name and real URL. If every API fails, the UI
// falls back to SAMPLE_LISTINGS, which are clearly labelled "Sample" in the UI.
import {
  Listing, classifyKind, isIndia, isIndiaLocation, stripHtml,
  cityOf, parseStipendMonthlyInr, dedupeListings, enrichListing,
} from './engine';
import boardsJson from './boards.json';

async function getJson(url: string, timeoutMs = 15000): Promise<any> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`${url} -> ${res.status}`);
    return await res.json();
  } finally { clearTimeout(t); }
}

/** Fill derived fields (city bucket + approx monthly stipend for sorting). */
function finish(l: Listing): Listing {
  return enrichListing({
    ...l,
    city: l.city ?? cityOf(l.location, l.remote),
    salaryMonthlyInr: parseStipendMonthlyInr(l.stipend),
  });
}

// ---------------------------------------------------------------------------
// Global job APIs (v1)
// ---------------------------------------------------------------------------
export async function fetchRemotive(): Promise<Listing[]> {
  const d = await getJson('https://remotive.com/api/remote-jobs?limit=100');
  return (d.jobs ?? []).map((j: any): Listing => finish({
    id: `remotive-${j.id}`, title: j.title, company: j.company_name,
    location: j.candidate_required_location || 'Remote',
    india: isIndia(j.candidate_required_location || ''), remote: true,
    stipend: j.salary || null, source: 'Remotive', url: j.url,
    postedAt: j.publication_date || null, deadline: null,
    tags: j.tags ?? [], description: stripHtml(j.description ?? '').slice(0, 1200),
    kind: classifyKind(j.title, j.job_type),
  }));
}

export async function fetchArbeitnow(): Promise<Listing[]> {
  const d = await getJson('https://www.arbeitnow.com/api/job-board-api');
  return (d.data ?? []).map((j: any): Listing => finish({
    id: `arbeitnow-${j.slug}`, title: j.title, company: j.company_name,
    location: j.remote ? `Remote · ${j.location}` : j.location,
    india: isIndia(j.location || ''), remote: !!j.remote,
    stipend: null, source: 'Arbeitnow', url: j.url,
    postedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : null,
    deadline: null, tags: j.tags ?? [],
    description: stripHtml(j.description ?? '').slice(0, 1200),
    kind: classifyKind(j.title, (j.job_types ?? []).join(' ')),
  }));
}

export async function fetchJobicy(): Promise<Listing[]> {
  const d = await getJson('https://jobicy.com/api/v2/remote-jobs?count=50');
  return (d.jobs ?? []).map((j: any): Listing => finish({
    id: `jobicy-${j.id}`, title: j.jobTitle, company: j.companyName,
    location: j.jobGeo || 'Remote',
    india: isIndia(j.jobGeo || ''), remote: true,
    stipend: j.salaryMin ? `${j.salaryCurrency ?? ''} ${j.salaryMin}–${j.salaryMax ?? ''} / ${j.salaryPeriod ?? 'year'}`.trim() : null,
    source: 'Jobicy', url: j.url,
    postedAt: j.pubDate || null, deadline: j.expiryDate || null,
    tags: [...(j.jobIndustry ?? []), ...(j.jobType ?? [])],
    description: stripHtml(j.jobDescription ?? j.jobExcerpt ?? '').slice(0, 1200),
    kind: classifyKind(j.jobTitle, [...(j.jobType ?? []), j.jobLevel ?? ''].join(' ')),
  }));
}

export async function fetchRemoteOK(): Promise<Listing[]> {
  const d = await getJson('https://remoteok.com/api');
  const rows = Array.isArray(d) ? d.slice(1) : []; // first row is legal notice
  return rows.map((j: any): Listing => finish({
    id: `remoteok-${j.id}`, title: j.position, company: j.company,
    location: j.location || 'Remote',
    india: isIndia(j.location || ''), remote: true,
    stipend: j.salary_min ? `$${j.salary_min}–$${j.salary_max} / year` : null,
    source: 'RemoteOK', url: j.url || j.apply_url,
    postedAt: j.date || null, deadline: null,
    tags: j.tags ?? [], description: stripHtml(j.description ?? '').slice(0, 1200),
    kind: classifyKind(j.position),
  }));
}

// ---------------------------------------------------------------------------
// Company-direct boards (v2) — verified live 2026-12-22, CORS * on all.
// Keep rule: every India-located role (tagged by kind) + intern/entry roles
// anywhere. Foreign senior roles are dropped so the radar stays India-first.
// ---------------------------------------------------------------------------
export type BoardPlatform = 'greenhouse' | 'lever' | 'ashby' | 'smartrecruiters' | 'workable';
export interface CompanyBoard { platform: BoardPlatform; slug: string; name: string }

// 75 verified boards (probed live 2026-12-22; see README). Shared with
// scripts/fetch-listings.mjs so browser + GitHub Actions use one list.
/** Dedupe boards by platform:slug (case-insensitive) — each endpoint fetched once. */
export function dedupeBoards(boards: CompanyBoard[]): CompanyBoard[] {
  const seen = new Set<string>(); const out: CompanyBoard[] = [];
  for (const b of boards) {
    const k = `${b.platform}:${b.slug.toLowerCase()}`;
    if (!seen.has(k)) { seen.add(k); out.push(b); }
  }
  return out;
}
export const COMPANY_BOARDS: CompanyBoard[] = dedupeBoards(boardsJson as CompanyBoard[]);

const keepCompanyRole = (l: Listing) => l.india || l.kind !== 'job';

export function mapGreenhouseJob(j: any, board: CompanyBoard): Listing {
  const location = j.location?.name || 'India';
  const departments = (j.departments ?? []).map((d: any) => d.name).filter(Boolean);
  const salaryMeta = (j.metadata ?? []).find((m: any) =>
    /salary|compensation|stipend/i.test(m.name ?? '') && m.value);
  return finish({
    id: `gh-${board.slug}-${j.id}`, title: j.title,
    company: j.company_name || board.name, location,
    india: isIndiaLocation(location), remote: /remote/i.test(location),
    stipend: salaryMeta ? String(salaryMeta.value) : null,
    source: board.name, url: j.absolute_url,
    postedAt: j.first_published || j.updated_at || null,
    deadline: j.application_deadline || null,
    tags: departments,
    description: stripHtml(j.content ?? '').slice(0, 1200),
    kind: classifyKind(j.title, departments.join(' ')),
    companyDirect: true,
  });
}

export function mapLeverJob(j: any, board: CompanyBoard): Listing {
  const cats = j.categories ?? {};
  const locations = [cats.location, ...(cats.allLocations ?? [])].filter(Boolean);
  const location = [...new Set(locations)].join(' · ') || 'India';
  const remote = /remote/i.test(j.workplaceType ?? '') || /remote/i.test(location);
  const sr = j.salaryRange;
  return finish({
    id: `lever-${board.slug}-${j.id}`, title: j.text, company: board.name,
    location: remote && !/remote/i.test(location) ? `Remote · ${location}` : location,
    india: isIndiaLocation(location) || /^in$/i.test(j.country ?? ''),
    remote,
    stipend: sr?.min ? `${sr.currency ?? ''} ${sr.min}–${sr.max ?? ''} / ${sr.interval ?? 'year'}`.trim() : null,
    source: board.name, url: j.hostedUrl || j.applyUrl,
    postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null,
    deadline: null,
    tags: [cats.team, cats.department, cats.commitment].filter(Boolean),
    description: stripHtml(j.descriptionPlain || j.openingPlain || j.description || '').slice(0, 1200),
    kind: classifyKind(j.text, cats.commitment ?? ''),
    companyDirect: true,
  });
}

export function mapAshbyJob(j: any, board: CompanyBoard): Listing {
  const locations = [j.location, ...(j.secondaryLocations ?? []).map((s: any) => s.location)].filter(Boolean);
  const location = [...new Set(locations)].join(' · ') || 'India';
  const remote = !!j.isRemote || /remote/i.test(j.workplaceType ?? '');
  const comp = j.compensation ?? {};
  return finish({
    id: `ashby-${board.slug}-${j.id}`, title: j.title, company: board.name,
    location: remote && !/remote/i.test(location) ? `Remote · ${location}` : location,
    india: isIndiaLocation(location), remote,
    stipend: comp.compensationTierSummary || comp.scrapeableCompensationSalarySummary || null,
    source: board.name, url: j.jobUrl || j.applyUrl,
    postedAt: j.publishedAt || null, deadline: null,
    tags: [j.department, j.team, j.employmentType].filter(Boolean),
    description: stripHtml(j.descriptionPlain || j.descriptionHtml || '').slice(0, 1200),
    kind: classifyKind(j.title, j.employmentType ?? ''),
    companyDirect: true,
  });
}

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function mapSmartRecruitersJob(j: any, board: CompanyBoard): Listing {
  const loc = j.location ?? {};
  const location = loc.fullLocation || [loc.city, loc.country].filter(Boolean).join(', ') || 'India';
  const remote = !!loc.remote || !!loc.hybrid;
  const exp = j.experienceLevel?.label ?? '';
  const type = j.typeOfEmployment?.label ?? '';
  return finish({
    id: `sr-${board.slug}-${j.id}`, title: j.name, company: board.name,
    location: remote && !/remote|hybrid/i.test(location) ? `${loc.hybrid ? 'Hybrid' : 'Remote'} · ${location}` : location,
    india: /^in$/i.test(loc.country ?? '') || isIndiaLocation(location),
    remote,
    stipend: null,
    source: board.name,
    url: `https://jobs.smartrecruiters.com/${board.slug}/${j.id}-${slugify(j.name ?? '')}`,
    postedAt: j.releasedDate || null, deadline: null,
    tags: [j.function?.label, j.department?.label, type, exp].filter(Boolean),
    // SmartRecruiters list API has no description; summarise published fields only.
    description: [j.function?.label, exp, type, location].filter(Boolean).join(' · '),
    kind: classifyKind(j.name, `${exp} ${type}`),
    companyDirect: true,
  });
}


export function mapWorkableJob(j: any, board: CompanyBoard): Listing {
  const locs = (j.locations ?? []).map((x: any) => [x.city, x.country].filter(Boolean).join(', ')).filter(Boolean);
  const location = [...new Set([j.city, j.country].filter(Boolean).join(', ') ? [[j.city, j.country].filter(Boolean).join(', '), ...locs] : locs)].join(' · ') || 'India';
  const remote = !!j.telecommuting;
  return finish({
    id: `workable-${board.slug}-${j.shortcode}`, title: j.title, company: board.name,
    location: remote && !/remote/i.test(location) ? `Remote · ${location}` : location,
    india: /india/i.test(location) || (j.locations ?? []).some((x: any) => x.countryCode === 'IN'),
    remote, stipend: null, source: board.name,
    url: j.url || j.application_url,
    postedAt: j.published_on || j.created_at || null, deadline: null,
    tags: [j.department, j.function, j.employment_type, j.experience, j.education].filter(Boolean),
    description: stripHtml(j.description ?? '').slice(0, 1200),
    kind: classifyKind(j.title, `${j.employment_type ?? ''} ${j.experience ?? ''}`),
    companyDirect: true,
  });
}

export function mapHimalayasJob(j: any): Listing {
  const locs: string[] = j.locationRestrictions ?? [];
  const location = locs.length ? `Remote · ${locs.join(', ')}` : 'Remote';
  return finish({
    id: `himalayas-${j.guid}`, title: j.title, company: j.companyName,
    location, india: locs.some((x: string) => /india/i.test(x)), remote: true,
    stipend: j.minSalary ? `${j.currency ?? ''} ${j.minSalary}${j.maxSalary && j.maxSalary !== j.minSalary ? '–' + j.maxSalary : ''} / ${j.salaryPeriod ?? 'month'}`.trim() : null,
    source: 'Himalayas', url: j.applicationLink || j.guid,
    postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : null,
    deadline: j.expiryDate ? new Date(j.expiryDate * 1000).toISOString() : null,
    tags: [...(j.parentCategories ?? []), j.employmentType].filter(Boolean),
    description: stripHtml(j.description ?? j.excerpt ?? '').slice(0, 1200),
    kind: classifyKind(j.title, j.employmentType ?? ''),
  });
}

/** Himalayas India internships — no key; server-side in Actions (no CORS for browser, fails soft). */
export async function fetchHimalayas(): Promise<Listing[]> {
  const rows: Listing[] = [];
  for (let page = 1; page <= 8; page++) {
    const d = await getJson(`https://himalayas.app/jobs/api/search?q=intern&country=India&page=${page}`);
    const jobs = d.jobs ?? [];
    rows.push(...jobs.map(mapHimalayasJob));
    if (!jobs.length || rows.length >= (d.totalCount ?? rows.length)) break;
  }
  return rows;
}

export interface ListingsJson {
  meta: { updated_at: string; total: number; india: number; interns: number;
    sources: Record<string, number>; departments: Record<string, number> };
  listings: Listing[];
}

/** Pre-fetched data refreshed by GitHub Actions cron (public/data/listings.json). */
export async function fetchListingsJson(): Promise<ListingsJson | null> {
  // Standalone tester opened via file:// has no sibling data file — skip the
  // probe entirely (zero 404/console noise) and go straight to live fetching.
  if (typeof location !== 'undefined' && location.protocol === 'file:') return null;
  try {
    const res = await fetch(`data/listings.json?t=${Date.now()}`, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    if (!/json/i.test(res.headers.get('content-type') ?? '')) return null;
    const d = await res.json();
    if (!d?.meta?.updated_at || !Array.isArray(d.listings) || !d.listings.length) return null;
    return { meta: d.meta, listings: d.listings.map((l: Listing) => enrichListing(l)) };
  } catch { return null; }
}

export async function fetchCompanyBoard(board: CompanyBoard): Promise<Listing[]> {
  let listings: Listing[] = [];
  if (board.platform === 'greenhouse') {
    const d = await getJson(`https://boards-api.greenhouse.io/v1/boards/${board.slug}/jobs?content=true`);
    listings = (d.jobs ?? []).map((j: any) => mapGreenhouseJob(j, board));
  } else if (board.platform === 'lever') {
    const d = await getJson(`https://api.lever.co/v0/postings/${board.slug}?mode=json`);
    listings = (Array.isArray(d) ? d : []).map((j: any) => mapLeverJob(j, board));
  } else if (board.platform === 'ashby') {
    const d = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${board.slug}?includeCompensation=true`);
    listings = (d.jobs ?? []).filter((j: any) => j.isListed !== false)
      .map((j: any) => mapAshbyJob(j, board));
  } else if (board.platform === 'workable') {
    const d = await getJson(`https://apply.workable.com/api/v1/widget/accounts/${board.slug}?details=true`);
    listings = (d.jobs ?? []).map((j: any) => mapWorkableJob(j, board));
  } else {
    // SmartRecruiters paginates at 100; cap at 300 postings per company.
    const rows: any[] = [];
    for (let offset = 0; offset < 300; offset += 100) {
      const d = await getJson(
        `https://api.smartrecruiters.com/v1/companies/${board.slug}/postings?limit=100&offset=${offset}`);
      rows.push(...(d.content ?? []));
      if (rows.length >= (d.totalFound ?? rows.length) || !(d.content ?? []).length) break;
    }
    listings = rows.map((j: any) => mapSmartRecruitersJob(j, board));
  }
  // Cap huge field-sales boards: all intern/entry + newest 150 India roles.
  const kept = listings.filter(keepCompanyRole);
  const priority = kept.filter((l) => l.kind !== 'job');
  const rest = kept.filter((l) => l.kind === 'job')
    .sort((a, b) => (b.postedAt ?? '').localeCompare(a.postedAt ?? '')).slice(0, 150);
  return [...priority, ...rest];
}

export interface FetchResult {
  listings: Listing[];
  liveSources: string[];
  failedSources: string[];
  fetchedAt: string; // ISO timestamp of this fetch
}

/**
 * All sources race via allSettled: a CORS-blocked or down feed
 * (RemoteOK/Arbeitnow/Jobicy/Workable boards included) lands in
 * failedSources and never blocks or contaminates the rest. Sample data is
 * only ever shown when this returns zero live listings (App banner).
 */
export async function fetchAllListings(): Promise<FetchResult> {
  const jobs: [string, () => Promise<Listing[]>][] = [
    ['Remotive', fetchRemotive], ['Arbeitnow', fetchArbeitnow],
    ['Jobicy', fetchJobicy], ['RemoteOK', fetchRemoteOK], ['Himalayas', fetchHimalayas],
    ...COMPANY_BOARDS.map((b): [string, () => Promise<Listing[]>] =>
      [b.name, () => fetchCompanyBoard(b)]),
  ];
  const settled = await Promise.allSettled(jobs.map(([, fn]) => fn()));
  const listings: Listing[] = []; const liveSources: string[] = []; const failedSources: string[] = [];
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value.length) { listings.push(...r.value); liveSources.push(jobs[i][0]); }
    else failedSources.push(jobs[i][0]);
  });
  return {
    listings: dedupeListings(listings),
    liveSources, failedSources,
    fetchedAt: new Date().toISOString(),
  };
}

// Clearly-labelled sample data so the app is fully testable offline.
// These are NOT real openings — the UI badges every one "SAMPLE".
const soon = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
export const SAMPLE_LISTINGS: Listing[] = [
  ['Frontend Developer Intern', 'TechMahal Labs', 'Bengaluru, India', '₹25,000/month', ['React', 'JavaScript', 'CSS'], 'Build React dashboards with TypeScript, HTML, CSS and Git. REST APIs integration.'],
  ['Data Analyst Intern', 'FinKaro', 'Remote · India', '₹20,000/month', ['Python', 'SQL', 'Excel'], 'Python, SQL and data analysis with pandas. Communication with product team.'],
  ['Machine Learning Intern', 'VisionAI India', 'Hyderabad, India', '₹40,000/month', ['Python', 'Machine Learning'], 'Machine learning models in Python, deep learning experiments, data structures.'],
  ['Backend Developer Intern', 'CloudNest', 'Pune, India', '₹30,000/month', ['Node.js', 'MongoDB'], 'Node.js REST APIs, MongoDB, Docker, AWS basics, testing with Jest.'],
  ['UI/UX Design Intern', 'PixelStudio', 'Remote · India', '₹15,000/month', ['Figma', 'UI/UX'], 'Figma design systems, UI design, user research, communication.'],
  ['Android Developer Intern', 'AppBazaar', 'Mumbai, India', null, ['Android', 'Kotlin'], 'Android apps in Kotlin, REST APIs, Git workflow.'],
  ['Full Stack Intern', 'StartupHub', 'Remote · Worldwide', '$800/month', ['React', 'Node.js', 'TypeScript'], 'React + Node.js + TypeScript full stack, PostgreSQL, Docker.'],
  ['Java Developer Intern', 'BankTech Solutions', 'Chennai, India', '₹22,000/month', ['Java', 'SQL'], 'Java services, SQL, problem solving and data structures.'],
  ['Content & SEO Intern', 'GrowthMint', 'Delhi, India', '₹12,000/month', ['Marketing', 'SEO'], 'Marketing, SEO, social media and content writing.'],
  ['Flutter Developer Intern', 'HealthKart Clone Labs', 'Remote · India', '₹18,000/month', ['Flutter', 'Dart'], 'Flutter mobile apps, REST APIs, Figma handoff.'],
  ['QA Testing Intern', 'QualityFirst', 'Ahmedabad, India', null, ['Testing', 'Selenium'], 'Testing web apps, Selenium automation, JavaScript basics.'],
  ['DevOps Intern', 'InfraScale', 'Remote · India', '₹35,000/month', ['Docker', 'AWS'], 'Docker, Kubernetes, AWS, Python scripting, Git CI.'],
  ['Digital Marketing Intern', 'GrowthMint', 'Bengaluru, India', '₹15,000/month', ['Marketing', 'SEO'], 'Digital marketing, SEO, social media marketing and performance marketing campaigns.'],
  ['Business Development Intern', 'SalesKaro', 'Mumbai, India', '₹20,000/month', ['Sales'], 'Business development, inside sales calls, field sales visits and client meetings.'],
  ['HR Intern', 'PeopleFirst', 'Pune, India', '₹12,000/month', ['Human Resources'], 'Human resources support: recruitment screening, talent acquisition and back office coordination.'],
  ['Accounts Intern', 'LedgerWorks', 'Delhi, India', '₹14,000/month', ['Accounting'], 'Accounting entries, accounts reconciliation, payroll support and finance reports in Excel.'],
  ['Customer Support Intern', 'HelpDesk India', 'Remote · India', '₹16,000/month', ['Customer Support'], 'Customer support over chat and calls, telecaller follow-ups, BPO voice process.'],
  ['Operations Intern', 'ShipFast Logistics', 'Hyderabad, India', '₹18,000/month', ['Operations'], 'Operations and supply chain coordination, warehouse inventory and logistics tracking.'],
  ['Content Writer Intern', 'StoryKart', 'Remote · India', '₹10,000/month', ['Content Writing'], 'Content writing, copywriter briefs, editing blogs and social media content.'],
  ['Data Analyst Intern', 'InsightLabs', 'Chennai, India', '₹25,000/month', ['Data Analysis', 'SQL'], 'Data analyst role: SQL, Excel, Power BI dashboards and business intelligence reports.'],
].map(([title, company, location, stipend, tags, description], i): Listing => finish({
  id: `sample-${i + 1}`, title: title as string, company: company as string,
  location: location as string, india: isIndia(location as string),
  remote: /remote/i.test(location as string),
  stipend: stipend as string | null, source: 'Sample', url: 'https://example.com/sample-listing',
  postedAt: soon(-(i % 6)), deadline: soon(3 + i * 2),
  tags: tags as string[], description: description as string,
  kind: 'intern', sample: true,
}));

// Government portals have no public API/feed (verified 2026-12-22) — curated
// link-out directory instead of scraping. Official links only.
export const GOV_PORTALS = [
  { name: 'PM Internship Scheme', url: 'https://pminternship.mca.gov.in/', who: '12th / diploma / degree students', note: 'Top-500 companies, stipend support. Apply on official portal.' },
  { name: 'AICTE Internship Portal', url: 'https://internship.aicte-india.org/', who: 'Diploma / degree students', note: 'AICTE-approved internships across India.' },
  { name: 'Apprenticeship India', url: 'https://www.apprenticeshipindia.gov.in/', who: '12th / ITI / diploma / degree', note: 'Govt apprenticeships with stipend by qualification.' },
  { name: 'National Career Service', url: 'https://www.ncs.gov.in/', who: 'All students & freshers', note: 'Govt job + internship listings, career centres.' },
  { name: 'Employment News', url: 'https://employmentnews.gov.in/', who: 'Degree / PG aspirants', note: 'Weekly govt job notifications.' },
];
