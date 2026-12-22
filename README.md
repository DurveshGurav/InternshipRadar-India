# InternshipRadar India

![InternshipRadar India](docs/images/banner.png)

**Internships for Indian students — by department first, matched to your education level and skills, auto-updating every 6 hours. No sign-up. Works on any phone.**

[![Tests](https://img.shields.io/badge/tests-117%2F117%20passing-brightgreen)](#testing)
[![Listings](https://img.shields.io/badge/listings-2%2C338%20live-blue)](#data-sources)
[![India](https://img.shields.io/badge/India-1%2C834%20listings-orange)](#data-sources)
[![Licence](https://img.shields.io/badge/licence-MIT-lightgrey)](LICENSE)

> **Live site:** `https://durveshgurav.github.io/InternshipRadar-India/` *(after Pages is enabled — see [Deployment](#deployment))*

![Home desktop](docs/images/home-desktop.png)

## Screenshots

| Home | Find | Departments | Dashboard |
|---|---|---|---|
| ![Home](docs/images/home-mobile.png) | ![Find](docs/images/find-mobile.png) | ![Departments](docs/images/departments-mobile.png) | ![Dashboard](docs/images/dashboard-mobile.png) |

| Profile & Skills | Tracker | Companies | Guide |
|---|---|---|---|
| ![Profile](docs/images/profile-skills-mobile.png) | ![Tracker](docs/images/tracker-mobile.png) | ![Companies](docs/images/companies-mobile.png) | ![Guide](docs/images/guide-mobile.png) |

## v11 — Real geographic India state-border map (Dec 2026)

![Geographic India Map & State Inspector](docs/images/v11-india-map.png)

- **Tile grid discarded.** The map is now India's **actual state/UT border polygons** — each state's border `<path>` itself is the button. Geometry: **geoBoundaries gbOpen IND ADM1** (source: DataMeet India community / Election Commission of India, **CC BY 2.5 India**, Runfola et al. 2020), converted offline (equirectangular projection + Douglas-Peucker simplification) and embedded in `src/lib/indiaGeo.ts` — no runtime fetch, all 36 states & UTs incl. J&K, Ladakh and callout hit-targets for Puducherry, Chandigarh, DNH & DD, Lakshadweep and Andaman & Nicobar. Boundaries reproduced as published by the dataset.
- **Border-driven interaction:** choropleth fill by live count, crisp borders; hover highlights the border sky-blue with inspector preview; selected state glows amber (brought to front via overlay so neighbours never cover it); labels inside large states, leader-pill callouts for compact states; keyboard + `aria-pressed`; lightweight **zoom/pan + reset** controls for tapping small states on mobile.
- Inspector, Explore CTA (`location: india, state, city: all` → `#find`), Top Hiring States and all v10 audit fixes unchanged.

## v10 — Audit fixes & interactive India Map (Dec 2026)

![India Map & State Inspector](docs/images/v10-india-map.png)

- **Interactive India Map & Live State Breakdown:** all **36 states & UTs** (incl. Ladakh, Andaman & Nicobar, Lakshadweep, DNH & DD) as coded tiles with live counts in a responsive 2-column stage (never collapses, all 4 themes). Clicking a state **selects it in place** — glowing amber border + pulse, hover sky highlight, full keyboard/ARIA support — and opens a **State Inspector**: total / internships / company-direct KPIs, top-city pills (tap → filtered Find), top companies, and an *Explore N listings in [State] →* CTA. Top Hiring States quick-select below.
- **Tighter India eligibility:** APAC/Asia alone no longer counts as India-eligible (Singapore/Tokyo inflation removed; −2 rows on the current dataset). Explicit India/worldwide/anywhere or an Indian city/state/abbreviation (`Mumbai, MH`, `Bengaluru, KA`) qualifies — abbreviations are word-boundary + case-sensitive, and 171 current locations now state-resolve via them.
- **No conflicting filters:** picking a state clears the city filter and vice versa — no false zero-result screens.
- **ATS dedupe:** company boards deduped by `platform:slug` before fetching (browser + Actions script); each endpoint fetched once per refresh.
- **Standalone tester hygiene:** single-file tester inlines JS/CSS + a `data:` favicon/og:image and drops the manifest link — zero 404s opened via `file://`; the hosted build keeps its PWA manifest. Missing `data/listings.json` fails soft straight into live fetching, and sample data is fenced behind a **DEMO / SAMPLE DATA** banner, never mixed silently with live results.

## v9 — Tactile 3D UI, flip-card intel & deep customization (Dec 2026)

| Card (3D tilt + holo) | Flip for Intel ↻ | 🎨 Customize UI | Kanban tracker |
|---|---|---|---|
| ![Card](docs/images/v9-card-mobile.png) | ![Flip](docs/images/v9-flip-mobile.png) | ![Customize](docs/images/v9-customize-mobile.png) | ![Kanban](docs/images/v9-kanban-mobile.png) |

- **Tactile 3D (Framer Motion):** listing cards tilt ±5° (`rotateX`/`rotateY`, perspective) toward the cursor with a pointer-following glare spotlight; **85%+ match cards** get a subtle holographic sheen. Primary CTAs are **3D push buttons** with a tactile bottom lip that compresses on click.
- **Flip for Intel ↻:** cards flip `rotateY: 180°` to show **🟢/🔴 flags** (direct career page, posted <24h, paid verified vs unpaid/performance-only, closing soon, no stipend published), **skill-gap breakdown** (✓ matched vs + missing, one tap adds a missing skill to your profile), and **📋 Copy Cold DM / Referral Pitch** — auto-generated for that company, role and your matched skills.
- **Tracker stage board:** toggle **List ⇄ Kanban** — *Saved → Applied → OA / Assignment → Interview → Offer* (+ Rejected), drag-drop with touch fallback, micro-confetti on Offer.
- **Student UX:** urgency badges (*Closes in 14h*, *Posted 3h ago*, *Rolling*), **🚨 Deadline Panic Mode** (saved or 70%+ match closing <72h only), quick pills **⚡ 2-Min Direct Apply · 💰 Paid Only · 🏠 Remote/WFH**, and **inbox-zero triage** (✓ Mark Applied · ⏰ Snooze 24h · ✕ Hide, with Show Hidden/Snoozed — nothing is permanently lost).
- **🎨 Customize UI (localStorage):** themes **Midnight Navy** (default) · **AMOLED Pitch Black** · **Paper Daylight** · **Cyber Emerald**; depth modes **3D Tactile · Soft Glass · Flat Minimal** (zero shadows/motion; `prefers-reduced-motion` honoured everywhere).
- **⚙️ Card Buttons:** pin your top 3 per card — Apply Direct, Find LinkedIn Referrer, Check Stipend/Reviews, Copy Summary, Share on WhatsApp. Referrer/stipend are honest **link-outs** (LinkedIn people search / AmbitionBox company search) — nothing is scraped.
- **Pinned filter presets:** `+ Save Current Filter` pins combos as one-tap pills in the top bar (📌 pin/unpin any saved search).
- **Keyboard:** `J`/`K` next/prev card, `F` flip, `S` save, `A` apply (ignored while typing).
- **Export / Import JSON Backup:** tracker, checklists, alerts, saved searches, triage, profile, skills, followed companies and UI settings — move devices with zero sign-up.

## v8 — Multi-page site + 2D interactions (Dec 2026)

The single filled page is now a proper multi-page site (hash routing, GitHub-Pages friendly), layout ideas adapted from LinkedIn / Internshala / WorkIndia:

- **Pages:** Home · Find Internships · Departments · Dashboard · My Profile & Skills · Tracker · Alerts & Saved Searches · Companies (+ per-company page) · Guide. Desktop top nav, mobile bottom nav with More sheet, breadcrumbs.
- **2D interactions:** Framer Motion page transitions, card stagger/hover, button springs, count-up KPIs, skeleton shimmer, toasts, animated charts, confetti on Offer / profile-complete, drag-drop tracker (touch fallback buttons).
- **Geographic India map:** tap a real state border to inspect live counts (geoBoundaries/DataMeet borders, CC BY 2.5 IN, simplified).
- **Hindi/Hinglish toggle** for core UI, **typo-tolerant fuzzy search** (`markting`, `banglore` work), **follow companies**, **PWA install prompt**, resume **.txt upload** auto-extracting skills (PDF = roadmap, labelled in UI).
- **Cloud sync scaffold:** optional Supabase config (`src/lib/supabase.ts`) with local fallback — connect your own keys to enable; nothing is faked.

## Features

| Area | What you get |
|---|---|
| Departments | 16 departments (IT, Data, Design, Marketing, Sales & BD, HR, Finance, Operations, Support, Core Engg, Healthcare, Education, Content, Legal, Hospitality, Product) as main categories with live counts |
| Student levels | 12th pass / Diploma / Degree (BTech/BSc/BCA) / PG eligibility filter + tags |
| Match score | Department + skills (proficiency/experience/proof-weighted) + education + location, breakdown per listing |
| Profile & Skills | Personal details, skills manager (main section), completeness + readiness scores, export/import |
| Tracker & timing | Saved→Applied→Interview→Offer→Rejected, drag-drop, deadline countdown, waiting days, action-needed panel |
| Dashboard | KPIs, department/city/education/work-mode charts, stipend histogram, trend, most-hiring companies |
| Alerts | Alert rules, saved searches, followed companies, new-since-last-visit |
| Auto-update | GitHub Actions fetches all sources every 6 hours; page re-checks every 30 min |

## How to use — step by step

**Step 1 — Open Home, pick your department.** Tap a department tile or search (typos are OK).

![Step 1 Home](docs/images/home-mobile.png)

**Step 2 — Set who you are.** Choose 12th / Diploma / Degree / PG so eligibility filtering works for you.

![Step 2 Departments](docs/images/departments-mobile.png)

**Step 3 — Fill My Profile & Skills.** Add skills with proficiency and experience — this drives your match %.

![Step 3 Profile](docs/images/profile-skills-mobile.png)

**Step 4 — Find and apply.** Filter by city/state (tap the India map), stipend, WFH; open a listing to see matched vs missing skills, then Apply on the company page.

![Step 4 Find](docs/images/find-mobile.png)

**Step 5 — Track everything.** Drag applications across stages; watch deadlines and follow-ups in Action Needed. Confetti when you reach Offer 🎉

![Step 5 Tracker](docs/images/tracker-mobile.png)

**Step 6 — Check Dashboard weekly.** See hottest departments, most-hiring companies and your skill gaps.

![Step 6 Dashboard](docs/images/dashboard-mobile.png)

## Architecture

```mermaid
flowchart LR
  A[75 Indian company boards<br/>Greenhouse/Lever/Ashby/<br/>SmartRecruiters/Workable] --> F[scripts/fetch-listings.mjs]
  B[Public APIs<br/>Himalayas/Remotive/<br/>Arbeitnow/Jobicy/RemoteOK] --> F
  F -->|GitHub Actions cron<br/>every 6 hours| J[data/listings.json]
  J --> S[React + TypeScript site<br/>GitHub Pages /docs]
  S --> U[Student phone/browser<br/>profile+skills in localStorage]
  S -.optional.-> SB[(Supabase<br/>your keys)]
```

## Data sources

| Source | Type | Notes |
|---|---|---|
| 75 Indian company career boards | Company-direct | Verified live; list in `src/lib/boards.json` |
| Himalayas, Remotive, Arbeitnow, Jobicy, RemoteOK | Public APIs | Legal, no-key feeds |
| PM Internship / AICTE / Apprenticeship India / NCS | Government link-out | No public API exists — official links, no scraping |
| LinkedIn / WorkIndia / Internshala / Naukri | ❌ Not used | No public API; scraping banned by their terms |

## Developer setup

```bash
npm install
npm run dev        # local dev
npm test           # 92 tests
npm run build      # production build
npm run fetch-data # refresh listings.json from all sources
```

## Deployment

1. Push this repo to GitHub (public).
2. Settings → Pages → Deploy from branch → `main` / `/docs` → live at `https://durveshgurav.github.io/InternshipRadar-India/`.
3. **Auto-refresh workflow (one manual step):** GitHub Apps cannot push workflow files, so add `.github/workflows/refresh-data.yml` once via the web UI, pasting `github-workflows/refresh-data.yml`. After that, data refreshes every 6 hours forever.
4. Optional: free Adzuna India keys as Actions secrets (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`); optional Supabase keys for cloud sync (see `src/lib/supabase.ts`).

## Testing

92/92 Vitest tests: match engine, departments, education inference, fuzzy search, routing, India state mapping, i18n, profile/skills weighting, tracker timing, dashboard analytics, data mappers.

## Roadmap

- Backend cron (30-min) + PostgreSQL + WhatsApp/push alerts
- Supabase auth + cloud profile sync (scaffold ready)
- PDF resume parsing, semantic AI matching + cover-letter draft (BYOK)
- More company boards + Adzuna India feed

## Resume bullets

- Built full-stack-style internship aggregator (React, TypeScript, Node) ingesting 2,338 live listings from 75 Indian company career boards + 5 public APIs with dedupe/classification pipeline
- Designed department-first taxonomy (16 departments) and weighted match scoring (department, skills proficiency/experience, education level) for 12th/diploma/degree/PG students
- Automated data refresh with GitHub Actions cron (6-hourly) serving a static GitHub Pages site; 92 automated tests

## Licence

MIT — see [LICENSE](LICENSE).

---

## Version history


**Internships for Indian students — by department first (IT, Data, Design, Marketing, Sales, HR, Finance…), for 12th pass, diploma/polytechnic, degree (BTech/BSc/BCA) and PG — matched to your department and updated automatically.**

InternshipRadar aggregates live internship / entry-level listings from Indian company
career pages + public job APIs, scores each one against *your department*, education level and skills, and gives
you a personal application tracker + deadline alerts — no sign-up, no account,
everything stored on your device.

> **Honest edge:** Internshala/LinkedIn make you scroll endless listings. Radar flips it —
> paste your resume, and listings are ranked by how well they match *you*, with the
> matched/missing skills shown for every role. Company-direct postings link straight to
> the company's own career page — no middleman, no stale reposts.


## v7 — My Profile & Skills hub + offer timing (Dec 2026)

New **My Profile & Skills ⭐** tab — the main personal hub:
- **Skills are the main section**: add skills with proficiency
  (Beginner→Expert), experience months, project proof link/note and
  certificate toggle, grouped Technical / Tools / Soft / Languages.
  Suggested skills per department (one-tap add), resume-paste auto-fill,
  skill-strength score, top skills, and skills now drive match % weighted
  by proficiency + experience + proof.
- **Personal details**: name, email, phone, city, education level
  (12th/diploma/degree/PG), college, course/branch, graduation year,
  CGPA/% optional, languages, GitHub/LinkedIn/portfolio, availability,
  duration, preferred departments/cities, WFH preference, min stipend.
  Profile-completeness % with missing-items guidance, application
  readiness score, helping tips, export/import profile JSON.
  Privacy: everything in localStorage on-device only.
- **Offer timing tracker**: every saved/applied listing shows when the
  offer came ("x days ago"), deadline countdown, applied date/time,
  stage-change history, interview date/time, waiting days, follow-up
  reminder, offer received date + stipend offered, joining date, and a
  per-application timeline. **Action needed** panel flags deadlines in
  3 days, follow-ups due, interviews upcoming and long waits.
- Best matches for your profile + new offers matching your skills since
  last visit, with timing.

## v6 — Dashboard & analytics (Dec 2026)

New **Dashboard** tab (open with `#dashboard`): 8 KPI cards (total, India,
internships, entry, new today, closing soon, avg stipend where known,
sources live), listings by department / city, education-level and work-mode
donuts, stipend histogram, posted-over-time trend (14/30 days), most-hiring
companies, hottest departments (new this week), source contribution,
personal dashboard (match distribution, top-10 matches, application funnel,
checklist progress, skill-gap top 5, alert/saved-search hits) and a refresh
status panel. Plain SVG charts, professional navy/slate, no chart library.
Dashboard scope syncs with the Find tab India/department filters; every
number is computed live from current listings (department/eligibility
inferred and labelled; stipend conversion approx).

## v5 — constantly updating data + GitHub hosting (Dec 2026)

**2,338 listings · 1,834 India · 260 internships** at last refresh, from
**75 verified Indian company career boards** (Greenhouse / Lever / Ashby /
SmartRecruiters / Workable — Swiggy, PhonePe, Paytm, Meesho, CRED, Groww,
Apna, Lokal, Sarvam AI, HackerRank…) + Himalayas India internships + global
boards. Board list: `src/lib/boards.json` (shared by site + refresh script).

**How it keeps refreshing (no server needed):**
1. GitHub Actions cron (`.github/workflows/refresh-data.yml`) runs
   `scripts/fetch-listings.mjs` **every 6 hours** server-side — no CORS limits.
2. It dedupes/classifies and commits `public/data/listings.json` +
   `docs/data/listings.json`.
3. GitHub Pages (main /docs) serves the site; the page loads
   `data/listings.json` first and re-checks every 30 minutes.
4. Optional: add free Adzuna India keys as Actions secrets
   (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`) to unlock the biggest India aggregator.

**Why not LinkedIn / WorkIndia / Internshala / Naukri data?** None offer a
public API for listings, and all four ban scraping/data-mining in their terms.
Radar uses only legal public feeds + company-direct boards, and links out to
government portals (PM Internship Scheme, AICTE, Apprenticeship India, NCS)
which also publish no feed.

**Deploy:** push to GitHub → Settings → Pages → Deploy from branch `main` /docs
→ live at `https://durveshgurav.github.io/InternshipRadar-India/`.
Workflow file note: GitHub Apps cannot push `.github/workflows/*`; add
`github-workflows/refresh-data.yml` via the GitHub web UI (Add file →
`.github/workflows/refresh-data.yml`) once, then auto-refresh runs forever.


## v4 — departments are the main categories (Dec 2026)

User feedback: *"instead of coding language it should be department name cause
that's the main categories — use idea from WorkIndia, LinkedIn etc."* Done:

- **Department taxonomy (16 + Other)** adapted from LinkedIn's job functions
  (Accounting, Administrative, Arts & Design, Business Development, Education,
  Engineering, Finance, Healthcare, HR, IT, Legal, Marketing, Media, Operations,
  Product, Sales, Support…) and WorkIndia's India-first role categories
  (Sales & Marketing, Tele-caller/BPO, Back Office, Accounts, Technician/ITI,
  Counter Sales/Retail, Front Office, Online Marketing), consolidated for students:
  IT & Software · Data & Analytics · Design & Creative · Product & Project ·
  Marketing · Sales & Business Development · HR & Admin · Finance & Accounts ·
  Operations & Supply Chain · Customer Support · Core Engineering · Healthcare ·
  Education & Training · Content & Media · Legal · Hospitality & Retail · Other.
- **Department = primary navigation** — "Browse by department" tile grid with live
  counts (India / total / intern) on the home screen; tap filters listings.
  Department filter also in the filters bar; department tag on every card and in
  compare/detail views.
- **"My department" multi-select** replaces the coding-language-first profile.
  Match score = **department fit 40 + skills 35 + education 15 +
  location/work-mode 10**, with the breakdown shown per listing. Skills are now
  a secondary refinement inside your department.
- Department is **inferred** from each posting's published function/team tags,
  then title, then description (keyword scoring; "Sales Engineer" → Sales,
  "Data Analyst" → Data, not IT) and labelled inferred in the UI.
- Live check 22 Dec 2026: 1,033 listings, 599 India — Finance & Accounts 124 India,
  Sales & BD 84, IT & Software 76, Marketing 57, Product & Project 50,
  Operations 44, Data 29, HR & Admin 25, Core Engineering 22, Legal 20,
  Customer Support 18, Content 16, Design 11, Education 5, Hospitality 1,
  Healthcare 0 India (5 global), Other 17 India (5.3% unclassified overall).

## v3 — professional, India-first, student-first (Dec 2026)

- **Professional redesign** — deep navy (`#0f2a4a`) + white/slate surfaces, one restrained
  blue accent (tasteful presets), subtle shadows, proper type hierarchy. No glassmorphism,
  no gradients. Light theme by default, dark professional theme toggle.
- **India-first** — India-only filter is ON by default and India listings rank first on
  every sort. Foreign roles appear only when remote-India-eligible (or via "All places").
- **Student levels** — pick *I am a: 12th pass / Diploma / Degree / PG / Any student*.
  Every listing gets an eligibility tag **inferred from posting keywords** (labelled as
  inferred in the UI — always confirm on the official posting), an education filter, and
  match scores favour roles your level is eligible for.
- **More student filters** — work mode (WFH / Hybrid / On-site), duration (≤2/3/6/12
  months, parsed from posting text), minimum stipend slider (₹/month), fresher-friendly
  toggle, deadline urgency badges (closes today / urgent / soon).
- **Saved searches** — one-tap re-apply of any filter combo.
- **New since your last visit** — India listings posted after you last opened Radar.
- **Compare** — pick 2–3 listings, side-by-side table (stipend as published, duration,
  eligibility, match, deadline, source).
- **Application checklist** — per saved job: read posting → tailor resume → cover note →
  apply → follow-up date → interview prep, with progress %.
- **Skill-gap roadmap** — missing skills ranked by how many of your top matches ask for them.
- **Auto-updating** — while the page is open, Radar re-checks all sources **every 30
  minutes** and whenever you return to the tab, detects new offers against the previous
  fetch, and shows a "N new offers" badge + toast + last-checked time. True 24/7 seeking
  with WhatsApp/Telegram alerts needs the backend cron (roadmap below) — a static page
  cannot run while closed, and the UI says so honestly.

### Research notes (India student internship landscape)

- Internshala's help centre states there is no age/degree restriction to apply on the
  platform; each employer states who can apply — hence inferred eligibility tags rather
  than hard gates. (pledgeasmile.com guide, accessed Dec 2026)
- PM Internship Scheme (Ministry of Corporate Affairs) accepts Higher Secondary
  Certificate holders; April 2026 terms open it to ages 18–25 with a minimum of
  ₹9,000/month. (pminternship.mca.gov.in via pledgeasmile.com summary)
- Apprenticeship stipend ranges by qualification (NAPS/NATS, indicative): 12th pass
  ₹8,000–11,000/month, diploma ₹10,000–15,000, BTech/BE ₹12,000–20,000, MBA
  ₹15,000–25,000; internships typically run 1–6 months, apprenticeships 6–12 months.
  (distileducation.com/apprenticeships.html)
- School/12th-pass internships are mostly remote, typically 1–3 months, stipends
  roughly ₹2,000–10,000/month by role. (padhaao.in guide)
- These ranges informed the stipend slider (₹0–50,000), duration filter and education
  levels. No statistics in the app itself are invented — all counts are computed live
  from fetched listings.

Live check 22 Dec 2026: 1,033 listings, 599 India/India-eligible, 349 student-tagged
(82 open to 12th pass, 83 diploma, 346 degree, 349 PG — inferred), 73 fresher-friendly,
24/24 sources responding.

## Features

- **Company-direct listings (v2)** — fetched live from the official career-board APIs of
  20 Indian companies: **Swiggy, Freshworks, Unacademy, NoBroker, Upstox**
  (SmartRecruiters), **CRED, Meesho, Paytm, MindTickle, Zeta, Pocket FM** (Lever),
  **Groww, HighRadius, Zenoti, Druva, InMobi, Glance, Observe.ai** (Greenhouse),
  **Sarvam AI, Bolna** (Ashby). Every board was verified live (HTTP 200, CORS-open)
  before inclusion. Keep rule: all India-located roles + intern/entry roles anywhere.
- **Global boards** — Remotive, Arbeitnow, Jobicy, RemoteOK. Every card labelled with
  its source and linked to the real posting; sample data (offline) is always badged
  `SAMPLE — not a real opening`. Dedupe prefers the company-direct posting.
- **Match % engine** — skill dictionary with alias detection (`Node.js`/`nodejs`,
  Java ≠ JavaScript), title-skill bonus, matched vs missing skill breakdown per listing.
- **Resume paste** — drop your resume text, skills are extracted automatically, on-device.
- **Filters** — India only / Remote / All, company chips, city (Bengaluru, Mumbai, Pune,
  Hyderabad, Delhi NCR, Chennai, Kolkata, Ahmedabad, Remote), company-direct only,
  intern vs entry level, category, stipend listed, freshness; sort by match, newest,
  highest stipend, or closing soonest.
- **Closing-soon section + NEW TODAY badges** — real deadlines from sources that publish
  them (Greenhouse application deadlines, Jobicy expiry), never invented.
- **Share** — native share sheet / copy link / WhatsApp share per listing.
- **Application tracker** — Saved → Applied → Interview → Rejected board with notes,
  dates and **CSV export** (localStorage).
- **Alerts** — keyword + location + minimum-match rules with live match counts.
  WhatsApp/Telegram delivery is roadmap; in-app alerts work today.
- **Stats dashboard** — total / India / company-direct / intern / new-today counts,
  average match, deadlines this week, per-source counts — all computed from the actual
  feed, never hardcoded. Last-updated timestamp + 1-hour localStorage cache with
  manual refresh.
- **PWA-ready** — manifest + icon, SEO/OG meta, installable when deployed.
- **Customizable** — accent colour + text size, dark radar emerald/amber glass design,
  phone-first responsive layout, skeleton loading + polished empty/error states.

## 🏗️ Architecture

```
src/
  lib/engine.ts    Pure core: skill extraction, match scoring, filters/sorts,
                   city buckets, stipend parsing, stats, alerts, tracker,
                   share/CSV/cache helpers (unit-tested)
  lib/sources.ts   API adapters: 4 global boards + 20 company career boards
                   (Greenhouse/Lever/Ashby/SmartRecruiters mappers)
                   + clearly-labelled offline sample data
  App.tsx          UI: Find / Tracker / Alerts / Profile tabs
  __tests__/       Vitest suite (61 tests)
public/            PWA manifest + icon
```

Design choice: all business logic is pure functions with no DOM/network access, so the
match engine, filters and tracker are fully testable and reusable (e.g. in a future
backend alert worker). Board mappers are pure too and fixture-tested.

### Source verification notes (2026-12-22)

Included only after a live probe returned real postings with
`Access-Control-Allow-Origin: *`. Excluded after probing: Himalayas and WorkingNomads
(no CORS headers — browser fetch would fail), The Muse API (403), Hacker News jobs
(stale intern postings), and same-slug foreign companies (e.g. Greenhouse `slice`,
Ashby `navi`/`scaler` are not the Indian startups). Internshala/LinkedIn have no
public API and are not scraped.

Known limits: company boards publish few true internships at any moment (most India
roles are full-time, tagged as such — use "Internships only" to filter); SmartRecruiters
list API has no description/stipend, so those cards show published function/level fields;
stipend sort uses an approximate monthly-INR conversion (display always shows the
original published string); first live load downloads ~9 MB of board JSON, then the
1-hour cache makes repeat visits instant.

## 🚀 Run it

```bash
npm install
npm run dev     # local dev server
npm test        # 61 unit tests
npm run build   # production build (static, deploy anywhere)
```

No API keys needed. Deploy the `dist/` folder to GitHub Pages / Vercel / Netlify as-is.

## 🗺️ Roadmap

- [ ] WhatsApp / Telegram deadline alerts (backend worker + cron)
- [ ] Backend aggregation + cron every 30 min → database, true 24/7 new-offer detection and alerts even when the site is closed (v3 does this client-side while open)
- [ ] More company boards as they adopt Greenhouse/Lever/Ashby/SmartRecruiters
- [ ] Resume PDF upload + parsing
- [ ] Community-submitted openings with moderation
- [x] Company pages filter, stipend sort, PWA manifest (v2)
- [x] Professional redesign, India-first, student levels, auto-refresh (v3)
- [x] Departments as main categories, department-first matching (v4)

## 📄 Resume bullets (for the builder)

- Built an internship aggregator (React + TypeScript + Vite) pulling ~1,000 live
  listings from 24 sources — including official career-board APIs of 20 Indian
  companies (Swiggy, CRED, Meesho, Paytm, Groww…) verified for CORS/reuse, with
  company-direct dedupe and per-source attribution.
- Designed a skill-matching engine (alias-aware extraction, weighted match scoring,
  matched/missing breakdown) plus city/company/stipend/deadline filtering and sorting,
  covered by 61 unit tests.
- Shipped application-tracker board with CSV export, alert rules, closing-soon
  deadlines, share-to-WhatsApp, 1-hour client cache and PWA manifest; phone-first
  responsive UI verified by screenshot QA.

## License

MIT
