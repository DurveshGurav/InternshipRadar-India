import { motion } from 'framer-motion';
import { Ctx } from '../components/ctx';
import { PageShell } from '../components/ui';
import { Page } from '../lib/routing';
import { t } from '../lib/i18n';

const STEPS: { title: string; body: string; page: Page; cta: string }[] = [
  { title: 'Pick your department + level', page: 'home', cta: 'Go to Home',
    body: 'On Home, tap “I am a: 12th pass / Diploma / Degree / PG” and your department (IT, Marketing, Sales, HR…). Department fit is the biggest part of your match % — like LinkedIn job functions, not just coding languages.' },
  { title: 'Build My Profile & Skills ⭐', page: 'profile', cta: 'Open Profile',
    body: 'Add skills with level + experience + project proof, or paste / upload (.txt) your resume and skills auto-fill on your device. Fill name, college, city — watch profile % climb to 100% (confetti included 🎉).' },
  { title: 'Find internships (typos OK!)', page: 'find', cta: 'Find now',
    body: 'Search “markting intern” or “banglore” — fuzzy search forgives spelling. Filter by state (or tap the India map on Home), city, WFH, stipend, duration, fresher-friendly. India listings always rank first.' },
  { title: 'Check match % before applying', page: 'find', cta: 'See matches',
    body: 'Every card shows match % = department 40 + skills 35 + education 15 + location 10, plus “You have” skills. Tap Details for the full breakdown and skills to learn. Compare 2–3 listings side by side.' },
  { title: 'Save, then apply direct', page: 'tracker', cta: 'Open tracker',
    body: 'Tap Save to add to your board, then Apply — the link goes to the company’s own career page (Swiggy, CRED, Meesho…), no middleman. Government portals (PM Internship, AICTE) are linked on Home.' },
  { title: 'Track every application', page: 'tracker', cta: 'My applications',
    body: 'Drag cards Saved → Applied → Interview → Offer (or use ◀ ▶ buttons on phone). Add notes, interview date, follow-up reminder, checklist. “Action needed” flags deadlines in 3 days. Offer stage = confetti 🎉' },
  { title: 'Set alerts + follow companies', page: 'alerts', cta: 'Set an alert',
    body: 'Alerts page: keyword + location + minimum match — see live hit counts instantly. Companies page: follow a company (★) to spot its new postings fast. Saved searches re-apply any filter combo in one tap.' },
  { title: 'Watch the Dashboard', page: 'dashboard', cta: 'Open Dashboard',
    body: 'Live analytics: listings by department/city/state, stipend ranges, hottest departments this week, your match distribution and application funnel. Numbers are computed from real listings — never invented.' },
];

export default function Guide({ ctx }: { ctx: Ctx }) {
  return (
    <PageShell title={t(ctx.lang, 'guide')}>
      <p className="sub" style={{ marginTop: -6 }}>
        {ctx.lang === 'hi'
          ? '8 आसान स्टेप — विभाग चुनो, प्रोफ़ाइल बनाओ, खोजो, अप्लाई करो, ऑफ़र तक ट्रैक करो।'
          : '8 simple steps — pick a department, build your profile, find, apply direct, track till offer.'}
      </p>
      <ol className="guidesteps">
        {STEPS.map((s, i) => (
          <motion.li key={s.title} className="guidestep"
            initial={{ opacity: 0, x: -18 }} animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.07, type: 'spring', stiffness: 200, damping: 24 }}>
            <span className="hownum">{i + 1}</span>
            <div>
              <h3>{s.title}</h3><p>{s.body}</p>
              <button className="ghostbtn" onClick={() => ctx.go(s.page)}>{s.cta} →</button>
            </div>
          </motion.li>
        ))}
      </ol>
      <section className="panel">
        <h2>Honest notes</h2>
        <ul className="tipslist">
          <li>Department + eligibility tags are <b>inferred</b> from posting text — always confirm on the official posting.</li>
          <li>LinkedIn / Internshala / WorkIndia / Naukri publish no public API and ban scraping, so Radar uses company-direct boards + legal public feeds and links out to government portals.</li>
          <li>Your profile, skills, saves and alerts stay in this browser (localStorage). No account. Cloud sync is a scaffold until Supabase keys are connected — see Profile.</li>
          <li>While the page is open, Radar re-checks for new offers every 30 minutes. True 24/7 WhatsApp alerts need a backend (roadmap).</li>
        </ul>
      </section>
    </PageShell>
  );
}
