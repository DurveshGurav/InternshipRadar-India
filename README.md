# InternshipRadar India

![InternshipRadar India](docs/images/banner.svg)

**Internships for Indian students — by department first, matched to your education level and skills, auto-updating every 6 hours. No sign-up. Works on any phone.**

[![Tests](https://img.shields.io/badge/tests-123%2F123%20passing-brightgreen)](#testing)
[![Listings](https://img.shields.io/badge/listings-2%2C338%20live-blue)](#data-sources--auto-refresh)
[![India](https://img.shields.io/badge/India-1%2C832%20listings-orange)](#data-sources--auto-refresh)
[![Licence](https://img.shields.io/badge/licence-MIT-lightgrey)](LICENSE)

> **Live site:** https://durveshgurav.github.io/InternshipRadar-India/

![InternshipRadar home](docs/images/home-desktop.svg)

InternshipRadar aggregates live internship and entry-level listings from Indian
company career pages and public job APIs, scores each one against *your*
department, education level and skills, and gives you a personal application
tracker with deadline alerts — no account, everything stored on your device.

**Honest edge:** big job boards make you scroll endless listings. Radar flips
it — add your skills once, and listings are ranked by how well they match
*you*, with matched/missing skills shown for every role. Company-direct
postings link straight to the company's own career page — no middleman, no
stale reposts.

## Screenshots

| Home | Find | Departments | Dashboard |
|---|---|---|---|
| ![Home](docs/images/home.svg) | ![Find](docs/images/find.svg) | ![Departments](docs/images/departments.svg) | ![Dashboard](docs/images/dashboard.svg) |

| Profile & Skills | Tracker | Companies | Guide |
|---|---|---|---|
| ![Profile & Skills](docs/images/profile.svg) | ![Tracker](docs/images/tracker.svg) | ![Companies](docs/images/companies.svg) | ![Guide](docs/images/guide.svg) |

| Geographic India map | Flip for Intel | Customize UI | Kanban tracker |
|---|---|---|---|
| ![India map](docs/images/india-map.svg) | ![Flip for Intel](docs/images/flip-intel.svg) | ![Customize UI](docs/images/customize.svg) | ![Kanban tracker](docs/images/kanban.svg) |

## Features

| Area | What you get |
|---|---|
| **Departments** | 16 departments as the main categories — IT & Software, Data & Analytics, Design & Creative, Product & Project, Marketing, Sales & Business Development, HR & Admin, Finance & Accounts, Operations & Supply Chain, Customer Support, Core Engineering, Healthcare, Education & Training, Content & Media, Legal, Hospitality & Retail — with live counts |
| **Student levels** | 12th pass / Diploma–Polytechnic / Degree (BTech/BSc/BCA) / PG eligibility filter and tags (inferred from posting text, labelled as such) |
| **Match score** | Department fit + skills (proficiency / experience / proof-weighted) + education + location/work-mode, with a per-listing breakdown |
| **India map** | Real geographic state-border map — tap any state to inspect live counts, top cities and companies, then explore its listings |
| **Flip for Intel** | 3D flip cards with green/red flags, skill-gap breakdown (one tap adds a missing skill), and one-click copy of a tailored cold DM / referral pitch |
| **Profile & Skills** | Personal details, skills manager, completeness and readiness scores, export/import — stored on-device only |
| **Tracker & timing** | Saved → Applied → OA/Assignment → Interview → Offer board (list or Kanban, drag-drop), deadline countdowns, waiting days, follow-up reminders, action-needed panel |
| **Dashboard** | KPIs, department/city/education/work-mode charts, stipend histogram, posting trend, most-hiring companies, skill gaps |
| **Student filters** | City/state, stipend slider, WFH/Hybrid/On-site, duration, fresher-friendly, ⚡ 2-Min Direct Apply, 💰 Paid Only, 🚨 Deadline Panic Mode, typo-tolerant search |
| **Alerts** | Alert rules, saved searches, pinned filter presets, followed companies, new-since-last-visit |
| **Customization** | 4 themes (Midnight Navy, AMOLED, Paper Daylight, Cyber Emerald), 3 depth modes (3D Tactile, Soft Glass, Flat Minimal), pinned card buttons, keyboard shortcuts (`J`/`K`/`F`/`S`/`A`), Hindi/Hinglish toggle, JSON backup export/import |
| **Auto-update** | GitHub Actions fetches all sources every 6 hours; the open page re-checks every 30 minutes |

## How to use — step by step

**Step 1 — Open Home and pick your department.** Tap a department tile, tap a
state on the India map, or search (typos are OK — `markting` works).

![Step 1 — Home](docs/images/home.svg)

**Step 2 — Set who you are.** Choose 12th / Diploma / Degree / PG so
eligibility filtering and match scores work for your level.

![Step 2 — Departments](docs/images/departments.svg)

**Step 3 — Fill My Profile & Skills.** Add what you know with proficiency and
experience — this is the main section and it drives your match %.

![Step 3 — Profile & Skills](docs/images/profile.svg)

**Step 4 — Find and apply.** Filter by state/city, stipend and work mode;
flip a card for flags and skill gaps; then apply on the company's own page.

![Step 4 — Find](docs/images/find.svg)

**Step 5 — Track everything.** Move applications across stages, watch
deadlines and follow-ups in Action Needed. Confetti when you reach Offer 🎉

![Step 5 — Tracker](docs/images/tracker.svg)

**Step 6 — Check the Dashboard weekly.** See the hottest departments,
most-hiring companies and your top skill gaps to learn next.

![Step 6 — Dashboard](docs/images/dashboard.svg)

## Data sources & auto-refresh

| Source | Type | Notes |
|---|---|---|
| 75 Indian company career boards | Company-direct | Greenhouse / Lever / Ashby / SmartRecruiters / Workable — Swiggy, PhonePe, Paytm, Meesho, CRED, Groww, Apna, Sarvam AI, HackerRank and more; verified live, list in `src/lib/boards.json` |
| Himalayas, Remotive, Arbeitnow, Jobicy, RemoteOK | Public APIs | Legal, no-key feeds |
| PM Internship / AICTE / Apprenticeship India / NCS | Government link-out | No public API exists — official links, no scraping |
| LinkedIn / WorkIndia / Internshala / Naukri | ❌ Not used | No public listings API; scraping is banned by their terms |

**How it keeps itself updated (no server needed):**

1. A GitHub Actions cron runs `scripts/fetch-listings.mjs` **every 6 hours**
   on GitHub's servers — even when nobody is visiting.
2. It fetches all sources, dedupes (preferring company-direct postings),
   classifies department/state/education, and commits fresh
   `data/listings.json`.
3. GitHub Pages serves the site with the new data; an open page also
   re-checks every 30 minutes and shows a "new offers" toast.

## Architecture

```mermaid
flowchart LR
  A[75 Indian company boards<br/>Greenhouse/Lever/Ashby/<br/>SmartRecruiters/Workable] --> F[scripts/fetch-listings.mjs]
  B[Public APIs<br/>Himalayas/Remotive/<br/>Arbeitnow/Jobicy/RemoteOK] --> F
  F -->|GitHub Actions cron<br/>every 6 hours| J[data/listings.json]
  J --> S[React + TypeScript site<br/>GitHub Pages /docs]
  S --> U[Student phone/browser<br/>profile + skills in localStorage]
  S -.optional.-> SB[(Supabase<br/>your keys)]
```

- **Frontend:** React + TypeScript + Vite + Framer Motion, multi-page
  (Home · Find · Departments · Dashboard · Profile & Skills · Tracker ·
  Alerts · Companies · Guide), phone-first.
- **Core logic:** pure, unit-tested functions for matching, filtering,
  department/education inference, tracker timing and dashboard analytics.
- **Map geometry:** geoBoundaries gbOpen IND ADM1 state borders
  (DataMeet India / Election Commission of India, CC BY 2.5 India),
  simplified and embedded — no runtime fetch.
- **Privacy:** zero sign-up; profile, skills and tracker live in
  `localStorage` on the user's device. Optional Supabase sync scaffold
  (`src/lib/supabase.ts`) activates only with your own keys.

## Developer setup

```bash
npm install
npm run dev        # local dev server
npm test           # 123 unit tests
npm run build      # production build
npm run fetch-data # refresh listings.json from all sources
```

No API keys needed.

## Deployment

1. Push this repo to GitHub (public).
2. Settings → Pages → Deploy from branch → `main` / `/docs` → live at
   `https://durveshgurav.github.io/InternshipRadar-India/`.
3. **Auto-refresh workflow (one manual step):** GitHub Apps cannot push
   workflow files, so add `.github/workflows/refresh-data.yml` once via the
   web UI, pasting `github-workflows/refresh-data.yml`. After that, data
   refreshes every 6 hours automatically.
4. Optional: free Adzuna India keys as Actions secrets
   (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`); optional Supabase keys for cloud sync.

## Testing

123/123 Vitest tests: match engine, departments, education inference,
fuzzy search, routing, India state mapping and map coverage, i18n,
profile/skills weighting, tracker timing, dashboard analytics, flip-card
intel, triage, customization, backup round-trip and data mappers.

## Roadmap

- Backend cron (30-min) + PostgreSQL + WhatsApp/push alerts
- Supabase auth + cloud profile sync (scaffold ready)
- PDF resume parsing, semantic AI matching + cover-letter draft (BYOK)
- More company boards + Adzuna India feed

## Resume bullets

- Built an internship aggregator (React, TypeScript, Node) ingesting 2,338
  live listings from 75 Indian company career boards + 5 public APIs, with
  dedupe/classification pipeline and per-source attribution
- Designed a department-first taxonomy (16 departments) and weighted match
  scoring (department, skill proficiency/experience, education level) for
  12th/diploma/degree/PG students, plus a real geographic India state map
  with live per-state breakdowns
- Automated data refresh with GitHub Actions cron (6-hourly) serving a
  static GitHub Pages site; 123 automated tests

## Licence & credits

MIT — see [LICENSE](LICENSE).

India state boundary geometry: geoBoundaries gbOpen IND ADM1
(source: DataMeet India community / Election Commission of India),
CC BY 2.5 India (Runfola et al. 2020, PLoS ONE), simplified for web use.
