// InternshipRadar data refresh — runs in GitHub Actions every 6 hours
// (and locally: `node scripts/fetch-listings.mjs`).
// Fetches every legal public source server-side (no CORS limits here),
// dedupes, and writes public/data/listings.json + docs/data/listings.json
// so the GitHub Pages site always serves fresh listings.
// LinkedIn / WorkIndia / Internshala / Naukri have no public API and ban
// scraping in their terms — they are deliberately NOT fetched here.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const boardsRaw = JSON.parse(await readFile(join(root, 'src/lib/boards.json'), 'utf8'));
const boards = [...new Map(boardsRaw.map((b) => [`${b.platform}:${b.slug.toLowerCase()}`, b])).values()];

const stripHtml = (h = '') => h.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
// v10: APAC/Asia alone no longer counts as India-eligible (Singapore/Tokyo inflation).
const INDIA_RE = /\bindia\b|\bworldwide\b|\banywhere\b|bengaluru|bangalore|mumbai|pune|hyderabad|delhi|gurgaon|gurugram|noida|chennai|kolkata|ahmedabad|jaipur|kochi|coimbatore|indore|lucknow|chandigarh|kozhikode|mysuru|nagpur|surat|vadodara|visakhapatnam|vijayawada|patna|bhopal|bhubaneswar|thiruvananthapuram|leh|port blair|kavaratti|silvassa|\b(MH|KA|TN|DL|UP|WB|GJ|RJ|AP|TS|KL|HR|PB|MP)\b/;
const isIndiaLoc = (loc = '') => INDIA_RE.test(loc);
function classifyKind(title = '', type = '') {
  const t = `${title} ${type}`.toLowerCase();
  if (/\bintern(ship)?\b|trainee|apprentice/.test(t)) return 'intern';
  if (/entry|fresher|graduate|junior|associate|0-1|0–1/.test(t)) return 'entry';
  return 'job';
}
async function getJson(url, timeoutMs = 30000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json', 'User-Agent': 'InternshipRadar-India/5.0 (+https://github.com/DurveshGurav/InternshipRadar-India)' } });
    if (!res.ok) throw new Error(`${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}
const base = (l) => ({ stipend: null, deadline: null, tags: [], description: '', ...l,
  description: stripHtml(l.description ?? '').slice(0, 700) });

// ---- company boards -------------------------------------------------------
async function fetchBoard(b) {
  let rows = [];
  if (b.platform === 'greenhouse') {
    const d = await getJson(`https://boards-api.greenhouse.io/v1/boards/${b.slug}/jobs?content=true`);
    rows = (d.jobs ?? []).map((j) => base({
      id: `gh-${b.slug}-${j.id}`, title: j.title, company: j.company_name || b.name,
      location: j.location?.name || 'India', india: isIndiaLoc(j.location?.name || ''),
      remote: /remote/i.test(j.location?.name || ''), source: b.name, url: j.absolute_url,
      postedAt: j.first_published || j.updated_at || null,
      tags: (j.departments ?? []).map((x) => x.name).filter(Boolean),
      description: j.content ?? '', kind: classifyKind(j.title), companyDirect: true }));
  } else if (b.platform === 'lever') {
    const d = await getJson(`https://api.lever.co/v0/postings/${b.slug}?mode=json`);
    rows = (Array.isArray(d) ? d : []).map((j) => {
      const cats = j.categories ?? {};
      const location = [...new Set([cats.location, ...(cats.allLocations ?? [])].filter(Boolean))].join(' · ') || 'India';
      const remote = /remote/i.test(j.workplaceType ?? '') || /remote/i.test(location);
      return base({
        id: `lever-${b.slug}-${j.id}`, title: j.text, company: b.name,
        location: remote && !/remote/i.test(location) ? `Remote · ${location}` : location,
        india: isIndiaLoc(location) || /^in$/i.test(j.country ?? ''), remote,
        stipend: j.salaryRange?.min ? `${j.salaryRange.currency ?? ''} ${j.salaryRange.min}–${j.salaryRange.max ?? ''} / ${j.salaryRange.interval ?? 'year'}`.trim() : null,
        source: b.name, url: j.hostedUrl || j.applyUrl,
        postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : null,
        tags: [cats.team, cats.department, cats.commitment].filter(Boolean),
        description: j.descriptionPlain || j.openingPlain || j.description || '',
        kind: classifyKind(j.text, cats.commitment ?? ''), companyDirect: true });
    });
  } else if (b.platform === 'ashby') {
    const d = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${b.slug}?includeCompensation=true`);
    rows = (d.jobs ?? []).filter((j) => j.isListed !== false).map((j) => {
      const location = [...new Set([j.location, ...(j.secondaryLocations ?? []).map((s) => s.location)].filter(Boolean))].join(' · ') || 'India';
      const remote = !!j.isRemote || /remote/i.test(j.workplaceType ?? '');
      return base({
        id: `ashby-${b.slug}-${j.id}`, title: j.title, company: b.name,
        location: remote && !/remote/i.test(location) ? `Remote · ${location}` : location,
        india: isIndiaLoc(location), remote,
        stipend: j.compensation?.compensationTierSummary || null,
        source: b.name, url: j.jobUrl || j.applyUrl, postedAt: j.publishedAt || null,
        tags: [j.department, j.team, j.employmentType].filter(Boolean),
        description: j.descriptionPlain || j.descriptionHtml || '',
        kind: classifyKind(j.title, j.employmentType ?? ''), companyDirect: true });
    });
  } else if (b.platform === 'workable') {
    const d = await getJson(`https://apply.workable.com/api/v1/widget/accounts/${b.slug}?details=true`);
    rows = (d.jobs ?? []).map((j) => {
      const location = [j.city, j.country].filter(Boolean).join(', ') || 'India';
      return base({
        id: `workable-${b.slug}-${j.shortcode}`, title: j.title, company: b.name,
        location: j.telecommuting && !/remote/i.test(location) ? `Remote · ${location}` : location,
        india: /india/i.test(location) || (j.locations ?? []).some((x) => x.countryCode === 'IN'),
        remote: !!j.telecommuting, source: b.name, url: j.url || j.application_url,
        postedAt: j.published_on || j.created_at || null,
        tags: [j.department, j.function, j.employment_type, j.experience, j.education].filter(Boolean),
        description: j.description ?? '',
        kind: classifyKind(j.title, `${j.employment_type ?? ''} ${j.experience ?? ''}`),
        companyDirect: true });
    });
  } else { // smartrecruiters, paginated, cap 300
    const all = [];
    for (let offset = 0; offset < 300; offset += 100) {
      const d = await getJson(`https://api.smartrecruiters.com/v1/companies/${b.slug}/postings?limit=100&offset=${offset}`);
      all.push(...(d.content ?? []));
      if (all.length >= (d.totalFound ?? all.length) || !(d.content ?? []).length) break;
    }
    const slugify = (s = '') => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    rows = all.map((j) => {
      const loc = j.location ?? {};
      const location = loc.fullLocation || [loc.city, loc.country].filter(Boolean).join(', ') || 'India';
      const remote = !!loc.remote || !!loc.hybrid;
      return base({
        id: `sr-${b.slug}-${j.id}`, title: j.name, company: b.name,
        location: remote && !/remote|hybrid/i.test(location) ? `${loc.hybrid ? 'Hybrid' : 'Remote'} · ${location}` : location,
        india: /^in$/i.test(loc.country ?? '') || isIndiaLoc(location), remote,
        source: b.name, url: `https://jobs.smartrecruiters.com/${b.slug}/${j.id}-${slugify(j.name)}`,
        postedAt: j.releasedDate || null,
        tags: [j.function?.label, j.department?.label, j.typeOfEmployment?.label, j.experienceLevel?.label].filter(Boolean),
        description: [j.function?.label, j.experienceLevel?.label, j.typeOfEmployment?.label, location].filter(Boolean).join(' · '),
        kind: classifyKind(j.name, `${j.experienceLevel?.label ?? ''} ${j.typeOfEmployment?.label ?? ''}`),
        companyDirect: true });
    });
  }
  const kept = rows.filter((l) => l.india || l.kind !== 'job');
  const priority = kept.filter((l) => l.kind !== 'job');
  const rest = kept.filter((l) => l.kind === 'job')
    .sort((a, b2) => (b2.postedAt ?? '').localeCompare(a.postedAt ?? '')).slice(0, 150);
  return [...priority, ...rest];
}

// ---- global / aggregator APIs ---------------------------------------------
const globals = [
  ['Himalayas', async () => {
    const rows = [];
    for (let page = 1; page <= 8; page++) {
      const d = await getJson(`https://himalayas.app/jobs/api/search?q=intern&country=India&page=${page}`);
      const jobs = d.jobs ?? [];
      rows.push(...jobs.map((j) => base({
        id: `himalayas-${j.guid}`, title: j.title, company: j.companyName,
        location: `Remote · ${(j.locationRestrictions ?? []).join(', ') || 'India'}`,
        india: (j.locationRestrictions ?? []).some((x) => /india/i.test(x)), remote: true,
        stipend: j.minSalary ? `${j.currency ?? ''} ${j.minSalary}${j.maxSalary && j.maxSalary !== j.minSalary ? '–' + j.maxSalary : ''} / ${j.salaryPeriod ?? 'month'}`.trim() : null,
        source: 'Himalayas', url: j.applicationLink || j.guid,
        postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : null,
        deadline: j.expiryDate ? new Date(j.expiryDate * 1000).toISOString() : null,
        tags: [...(j.parentCategories ?? []), j.employmentType].filter(Boolean),
        description: j.description ?? j.excerpt ?? '',
        kind: classifyKind(j.title, j.employmentType ?? '') })));
      if (!jobs.length || rows.length >= (d.totalCount ?? rows.length)) break;
    }
    return rows;
  }],
  ['Remotive', async () => {
    const d = await getJson('https://remotive.com/api/remote-jobs?limit=100');
    return (d.jobs ?? []).map((j) => base({
      id: `remotive-${j.id}`, title: j.title, company: j.company_name,
      location: j.candidate_required_location || 'Remote',
      india: isIndiaLoc(j.candidate_required_location || ''), remote: true,
      stipend: j.salary || null, source: 'Remotive', url: j.url,
      postedAt: j.publication_date || null, tags: j.tags ?? [],
      description: j.description ?? '', kind: classifyKind(j.title, j.job_type) }));
  }],
  ['Arbeitnow', async () => {
    const d = await getJson('https://www.arbeitnow.com/api/job-board-api');
    return (d.data ?? []).map((j) => base({
      id: `arbeitnow-${j.slug}`, title: j.title, company: j.company_name,
      location: j.remote ? `Remote · ${j.location}` : j.location,
      india: isIndiaLoc(j.location || ''), remote: !!j.remote,
      source: 'Arbeitnow', url: j.url,
      postedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : null,
      tags: j.tags ?? [], description: j.description ?? '',
      kind: classifyKind(j.title, (j.job_types ?? []).join(' ')) }));
  }],
  ['Jobicy', async () => {
    const d = await getJson('https://jobicy.com/api/v2/remote-jobs?count=50');
    return (d.jobs ?? []).map((j) => base({
      id: `jobicy-${j.id}`, title: j.jobTitle, company: j.companyName,
      location: j.jobGeo || 'Remote', india: isIndiaLoc(j.jobGeo || ''), remote: true,
      source: 'Jobicy', url: j.url, postedAt: j.pubDate || null,
      deadline: j.expiryDate || null, tags: [...(j.jobIndustry ?? []), ...(j.jobType ?? [])],
      description: j.jobDescription ?? j.jobExcerpt ?? '',
      kind: classifyKind(j.jobTitle, [...(j.jobType ?? []), j.jobLevel ?? ''].join(' ')) }));
  }],
  ['RemoteOK', async () => {
    const d = await getJson('https://remoteok.com/api');
    return (Array.isArray(d) ? d.slice(1) : []).map((j) => base({
      id: `remoteok-${j.id}`, title: j.position, company: j.company,
      location: j.location || 'Remote', india: isIndiaLoc(j.location || ''), remote: true,
      stipend: j.salary_min ? `$${j.salary_min}–$${j.salary_max} / year` : null,
      source: 'RemoteOK', url: j.url || j.apply_url, postedAt: j.date || null,
      tags: j.tags ?? [], description: j.description ?? '', kind: classifyKind(j.position) }));
  }],
  // Adzuna India — only when free keys are set as Actions secrets.
  ['Adzuna India', async () => {
    const id = process.env.ADZUNA_APP_ID, key = process.env.ADZUNA_APP_KEY;
    if (!id || !key) return [];
    const rows = [];
    for (const q of ['intern', 'fresher', 'trainee']) {
      const d = await getJson(`https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${id}&app_key=${key}&results_per_page=50&what=${q}&content-type=application/json`);
      rows.push(...(d.results ?? []).map((j) => base({
        id: `adzuna-${j.id}`, title: j.title, company: j.company?.display_name ?? 'Adzuna',
        location: j.location?.display_name ?? 'India', india: true,
        remote: /remote|work from home/i.test(`${j.title} ${j.location?.display_name ?? ''}`),
        stipend: j.salary_min ? `₹${Math.round(j.salary_min)}–${Math.round(j.salary_max ?? j.salary_min)} / year` : null,
        source: 'Adzuna India', url: j.redirect_url, postedAt: j.created || null,
        tags: [j.category?.label, j.contract_type].filter(Boolean),
        description: j.description ?? '', kind: classifyKind(j.title, j.contract_type ?? '') })));
    }
    return rows;
  }],
];

// ---- run -------------------------------------------------------------------
const jobs = [
  ...boards.map((b) => [b.name, () => fetchBoard(b)]),
  ...globals,
];
const settled = [];
const CONCURRENCY = 8;
for (let i = 0; i < jobs.length; i += CONCURRENCY) {
  settled.push(...await Promise.allSettled(jobs.slice(i, i + CONCURRENCY).map(([, fn]) => fn())));
}
const listings = []; const sources = {}; const failed = [];
settled.forEach((r, i) => {
  if (r.status === 'fulfilled' && r.value.length) {
    listings.push(...r.value); sources[jobs[i][0]] = (sources[jobs[i][0]] ?? 0) + r.value.length;
  } else if (r.status === 'rejected') failed.push(jobs[i][0]);
});
// Dedupe by company+title+location, preferring company-direct.
const byKey = new Map();
for (const l of listings) {
  const k = `${l.company}|${l.title}|${l.location}`.toLowerCase().replace(/\s+/g, ' ');
  const cur = byKey.get(k);
  if (!cur || (l.companyDirect && !cur.companyDirect)) byKey.set(k, l);
}
const deduped = [...byKey.values()]
  .sort((a, b) => Number(b.india) - Number(a.india) || (b.postedAt ?? '').localeCompare(a.postedAt ?? ''));
if (!deduped.length) { console.error('No listings fetched — keeping previous data.'); process.exit(1); }

const payload = {
  meta: {
    updated_at: new Date().toISOString(),
    total: deduped.length,
    india: deduped.filter((l) => l.india).length,
    interns: deduped.filter((l) => l.kind === 'intern').length,
    boards: boards.length,
    sources, failed_sources: failed,
  },
  listings: deduped,
};
const json = JSON.stringify(payload);
for (const dir of ['public/data', 'docs/data']) {
  await mkdir(join(root, dir), { recursive: true });
  await writeFile(join(root, dir, 'listings.json'), json);
}
console.log(`listings=${payload.meta.total} india=${payload.meta.india} interns=${payload.meta.interns} sources=${Object.keys(sources).length} failed=${failed.length} bytes=${json.length}`);
