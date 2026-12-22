import { motion } from 'framer-motion';
import { Ctx } from '../components/ctx';
import { CountUp, SkeletonCards } from '../components/ui';
import ListingCard from '../components/ListingCard';
import IndiaMap from '../components/IndiaMap';
import { DEPARTMENTS, EDUCATION_LABELS, EducationLevel, DEFAULT_FILTERS, daysUntil, deadlineUrgency, withStateFilter, withCityFilter } from '../lib/engine';
import { GOV_PORTALS } from '../lib/sources';
import { t } from '../lib/i18n';

const LEVELS: EducationLevel[] = ['12th', 'diploma', 'degree', 'pg', 'any'];

export default function Home({ ctx }: { ctx: Ctx }) {
  const { lang, stats, filters, setFilters, go } = ctx;
  const featured = ctx.results.slice(0, 6);
  return (
    <motion.main initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.32 }}>
      <section className="hero">
        <h2 className="herotitle">{t(lang, 'heroTitle')}</h2>
        <p className="herosub">{t(lang, 'heroSub')}</p>
        <form className="searchrow" onSubmit={(e) => { e.preventDefault(); go('find'); }}>
          <input type="search" placeholder={t(lang, 'searchPlaceholder')} aria-label="Search internships"
            value={filters.query} onChange={(e) => setFilters({ ...filters, query: e.target.value })} />
          <motion.button whileTap={{ scale: 0.95 }} className="bigbtn" type="submit">{t(lang, 'findBtn')}</motion.button>
          <button type="button" className="ghostbtn" onClick={() => ctx.loadLive(true)} disabled={ctx.checking}>
            {ctx.checking ? 'Checking…' : t(lang, 'refresh')}
          </button>
          {ctx.installPrompt && (
            <button type="button" className="ghostbtn" onClick={ctx.installPrompt}>📲 {t(lang, 'installApp')}</button>
          )}
        </form>
        <div className={`notice ${ctx.loadError ? 'error' : ''}`} role={ctx.loadError ? 'alert' : undefined}>
          {ctx.liveInfo}
          {ctx.fmtChecked && <div className="updated">Last checked: {ctx.fmtChecked} · auto-checks every 30 minutes + when you return to this tab</div>}
          {ctx.loadError && <button className="ghostbtn" style={{ marginTop: 8 }} onClick={() => ctx.loadLive(true)} disabled={ctx.checking}>Try again</button>}
        </div>
        <div className="levelrow" role="group" aria-label="Your education level">
          <span className="label">{lang === 'hi' ? 'मैं हूँ:' : 'I am a:'}</span>
          {LEVELS.map((level) => (
            <button key={level} className={`levelbtn ${ctx.studentLevel === level ? 'on' : ''}`}
              onClick={() => ctx.setStudentLevel(level)}>{EDUCATION_LABELS[level]}</button>
          ))}
        </div>
        <div className="mydept" role="group" aria-label="My department">
          <span className="label">{lang === 'hi' ? 'मेरा विभाग:' : 'My department:'}</span>
          {DEPARTMENTS.filter((d) => d.id !== 'other').map((d) => (
            <button key={d.id} className={`deptchip ${ctx.myDepartments.includes(d.id) ? 'on' : ''}`}
              aria-pressed={ctx.myDepartments.includes(d.id)} onClick={() => ctx.toggleDepartment(d.id)}>
              {ctx.myDepartments.includes(d.id) ? '✓ ' : ''}{d.icon} {d.label}
            </button>
          ))}
        </div>
      </section>

      <section className="stats" aria-label="Radar stats">
        {([
          [stats.india, 'India / India-eligible listings'], [stats.interns, 'intern roles'],
          [stats.companyDirect, 'company-direct postings'], [stats.newToday, 'posted in last 24 hours'],
          [stats.deadlinesThisWeek, 'deadlines this week'], [ctx.tracked.length, 'applications tracked'],
        ] as [number, string][]).map(([n, label], i) => (
          <motion.div className="stat" key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}>
            <b><CountUp value={n} /></b><span>{label}</span>
          </motion.div>
        ))}
        <div className="stat"><b><CountUp value={stats.avgMatch} suffix="%" /></b>
          <span>average match (department + skills + level)</span></div>
      </section>

      <section aria-label="Browse by department" className="deptsection">
        <h2 className="sectionhead">{t(lang, 'browseDept')}
          <button className="linkbtn" onClick={() => go('departments')}>{t(lang, 'seeAll')} →</button></h2>
        <div className="deptgrid">
          {ctx.deptCounts.slice(0, 8).map((d, i) => (
            <motion.button key={d.id} className="depttile" whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
              onClick={() => { setFilters({ ...filters, department: d.id }); go('find'); }}>
              <span className="depticon">{d.icon}</span><b>{d.label}</b>
              <span>{d.indiaCount} India · {d.count} total{d.internCount ? ` · ${d.internCount} intern` : ''}</span>
            </motion.button>
          ))}
        </div>
      </section>

      <IndiaMap listings={ctx.listings} lang={lang}
        onExplore={(state) => {
          setFilters({ ...withStateFilter(DEFAULT_FILTERS, state), location: 'india', city: 'all' });
          go('find');
        }}
        onCity={(city) => {
          setFilters({ ...withCityFilter(DEFAULT_FILTERS, city), location: 'india' });
          go('find');
        }} />

      {ctx.soon.length > 0 && (
        <section aria-label="Closing soon">
          <h2 className="sectionhead">{t(lang, 'closingSoon')} <span className="sub">— apply before these deadlines</span></h2>
          <div className="closingrow">
            {ctx.soon.map((l) => {
              const d = daysUntil(l.deadline);
              return (
                <button key={l.id} className="closingcard" onClick={() => ctx.setDetail(l)}>
                  <b>{l.title}</b><span>{l.company} · {l.location}</span>
                  <span className={`badge ${deadlineUrgency(l.deadline) === 'urgent' || deadlineUrgency(l.deadline) === 'today' ? 'urgent' : 'soon'}`}>
                    {d === 0 ? 'Closes today' : `${d} day${d === 1 ? '' : 's'} left`}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section aria-label="New and featured">
        <h2 className="sectionhead">{t(lang, 'newFeatured')}
          <button className="linkbtn" onClick={() => go('find')}>{t(lang, 'seeAll')} →</button></h2>
        {ctx.checking && ctx.listings.every((l) => l.sample)
          ? <SkeletonCards />
          : <div className="grid">
              {featured.map((l, i) => (
                <ListingCard key={l.id} l={l} i={i} lang={lang}
                  saved={ctx.trackedIds.has(l.id)} inCompare={ctx.compareIds.includes(l.id)}
                  onOpen={ctx.setDetail} onSave={ctx.toggleSave}
                  onCompare={ctx.toggleCompare} onShare={ctx.shareListing} {...ctx.cardExtras(l)} />
              ))}
            </div>}
      </section>

      <section className="panel howstrip" aria-label="How it works">
        <h2>{t(lang, 'howItWorks')}</h2>
        <div className="howgrid">
          {[
            ['1', 'Pick department + level', 'IT, Marketing, Sales… and 12th / diploma / degree / PG.'],
            ['2', 'Add your skills', 'Paste resume or tap skills — match % updates instantly.'],
            ['3', 'Save & apply direct', 'Apply on the company’s own page. No middleman.'],
            ['4', 'Track till offer 🎉', 'Board, deadlines, alerts — offer pe confetti!'],
          ].map(([n, h, p]) => (
            <div className="howstep" key={n}><span className="hownum">{n}</span><b>{h}</b><p>{p}</p></div>
          ))}
        </div>
        <button className="ghostbtn" onClick={() => go('guide')}>{t(lang, 'guide')} →</button>
      </section>

      <section aria-label="Government internship portals" className="govsection">
        <h2 className="sectionhead">{t(lang, 'govPortals')} <span className="sub">— official link-outs (no public feed, so Radar links you directly instead of scraping)</span></h2>
        <div className="govgrid">
          {GOV_PORTALS.map((g) => (
            <a key={g.name} className="govcard" href={g.url} target="_blank" rel="noreferrer">
              <b>{g.name}</b><span>{g.who}</span><span>{g.note}</span><span className="govlink">Open official portal ↗</span>
            </a>
          ))}
        </div>
      </section>
    </motion.main>
  );
}
