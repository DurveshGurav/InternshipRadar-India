import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Listing, Filters, DEFAULT_FILTERS, AlertRule, TrackedItem, Stage,
  upsertTracked, removeTracked, matchScore, closingSoon,
  companyCounts, cityCounts, shareText, whatsAppShareUrl, trackedToCsv, isCacheFresh,
  EducationLevel, EDUCATION_LABELS, eligibleFor, isNewToday,
  diffNewListings, newSinceLastVisit, shouldAutoRefresh, AUTO_REFRESH_MS,
  SavedSearch, compareListings, skillGapRoadmap,
  DEPARTMENTS, DEPARTMENT_LABELS, DepartmentId, departmentOf, departmentCounts,
  enrichListing, MatchProfile, applyFilters, computeStats, daysUntil,
} from './lib/engine';
import { UserProfile, SkillEntry, EMPTY_PROFILE, makeSkill, categoryOfSkill, skillWeights } from './lib/profile';
import { fetchAllListings, fetchListingsJson, SAMPLE_LISTINGS, COMPANY_BOARDS } from './lib/sources';
import { parseHash, navigate, Page, Route } from './lib/routing';
import { Lang, t } from './lib/i18n';
import { Ctx, ACCENTS } from './components/ctx';
import { TopNav, BottomNav } from './components/Nav';
import { celebrate, PageShell } from './components/ui';
import { EduBadge, MODE_LABEL } from './components/ListingCard';
import Home from './pages/Home';
import Find from './pages/Find';
import Departments from './pages/Departments';
import Companies from './pages/Companies';
import Tracker from './pages/Tracker';
import Alerts from './pages/Alerts';
import Guide from './pages/Guide';
import ProfilePage from './pages/ProfilePage';
import Dashboard from './pages/Dashboard';
import Customize from './components/Customize';
import {
  UiSettings, DEFAULT_UI, normalizeUi, TriageState, EMPTY_TRIAGE,
  triageHide as v9Hide, triageSnooze as v9Snooze, triageRestore as v9Restore,
  triageStatus, makeBackup, parseBackup,
} from './lib/v9';

const load = <T,>(key: string, fallback: T): T => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback; }
  catch { return fallback; }
};
const save = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };

interface CacheShape {
  savedAt: number; listings: Listing[];
  liveSources: string[]; failedSources: string[]; fetchedAt: string;
}

const ALL_DEPT_IDS = DEPARTMENTS.map((d) => d.id);

export default function App() {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  const page = route.page;
  const go = useCallback((p: Page, param?: string | null) => navigate(p, param), []);
  useEffect(() => {
    const onHash = () => { setRoute(parseHash(location.hash)); window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const [lang, setLang] = useState<Lang>(() => load('ir-lang', 'en'));
  useEffect(() => { save('ir-lang', lang); document.documentElement.lang = lang === 'hi' ? 'hi' : 'en'; }, [lang]);
  const [followed, setFollowed] = useState<string[]>(() => load('ir-followed-companies', []));
  useEffect(() => save('ir-followed-companies', followed), [followed]);
  const toggleFollow = (company: string) => setFollowed((cur) => {
    const has = cur.includes(company);
    showToastRef.current(has ? `Unfollowed ${company}` : `★ Following ${company}`);
    return has ? cur.filter((c) => c !== company) : [...cur, company];
  });
  // PWA install prompt
  const installEvent = useRef<{ prompt: () => void } | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  useEffect(() => {
    const onBip = (e: Event) => { e.preventDefault(); installEvent.current = e as unknown as { prompt: () => void }; setCanInstall(true); };
    window.addEventListener('beforeinstallprompt', onBip);
    return () => window.removeEventListener('beforeinstallprompt', onBip);
  }, []);
  const installPrompt = canInstall ? () => { installEvent.current?.prompt(); setCanInstall(false); } : null;
  const [listings, setListings] = useState<Listing[]>(SAMPLE_LISTINGS);
  const [liveInfo, setLiveInfo] = useState('Showing labelled sample data while live listings load…');
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [newCount, setNewCount] = useState(0);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS); // India-only by default
  const [studentLevel, setStudentLevel] = useState<EducationLevel>(() => load('ir-level', 'degree'));
  const [myDepartments, setMyDepartments] = useState<DepartmentId[]>(
    () => load<DepartmentId[]>('ir-departments', ['it-software']).filter((d) => ALL_DEPT_IDS.includes(d)));
  const [skillEntries, setSkillEntries] = useState<SkillEntry[]>(() =>
    load<SkillEntry[]>('ir-skill-entries', []).length
      ? load<SkillEntry[]>('ir-skill-entries', [])
      : load<string[]>('ir-skills', ['React', 'JavaScript', 'Python', 'Git'])
          .map((n) => makeSkill(n, categoryOfSkill(n))));
  const skills = skillEntries.map((x) => x.name);
  const setSkills = (names: string[] | ((cur: string[]) => string[])) => {
    const next = typeof names === 'function' ? names(skills) : names;
    setSkillEntries(next.map((n) => skillEntries.find((x) => x.name === n) ?? makeSkill(n, categoryOfSkill(n))));
  };
  const [userProfile, setUserProfile] = useState<UserProfile>(() => ({
    ...EMPTY_PROFILE, ...load<Partial<UserProfile>>('ir-user-profile', {}),
  }));
  const [tracked, setTracked] = useState<TrackedItem[]>(() => load('ir-tracked', []));
  const [alerts, setAlerts] = useState<AlertRule[]>(() => load('ir-alerts', []));
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>(() => load('ir-saved-searches', []));
  const [checklists, setChecklists] = useState<Record<string, boolean[]>>(() => load('ir-checklists', {}));
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [detail, setDetail] = useState<Listing | null>(null);
  const [accent, setAccent] = useState(() => load('ir-accent', ACCENTS[0]));
  const [fontSize, setFontSize] = useState(() => load('ir-font', 16));
  const [ui, setUiState] = useState<UiSettings>(() => normalizeUi(load('ir-ui-v9', DEFAULT_UI)));
  const [triage, setTriage] = useState<TriageState>(() => load('ir-triage', EMPTY_TRIAGE));
  const [showCustomize, setShowCustomize] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);
  const showToastRef = useRef<(m: string) => void>(() => {});
  const lastCheckedRef = useRef<number | null>(null);
  const checkingRef = useRef(false);
  // Previous visit timestamp (for "new since last visit"), captured once.
  const [prevVisit] = useState<number | null>(() => load<number | null>('ir-last-visit', null));
  useEffect(() => {
    setUserProfile((cur) => ({
      ...cur,
      level: cur.level ?? studentLevel,
      departments: cur.departments.length ? cur.departments : myDepartments,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => save('ir-departments', myDepartments), [myDepartments]);
  useEffect(() => save('ir-skills', skills), [skills]);
  useEffect(() => save('ir-skill-entries', skillEntries), [skillEntries]);
  useEffect(() => save('ir-user-profile', userProfile), [userProfile]);
  // Profile hub is source of truth for level/departments once edited there.
  const applyProfile = (next: UserProfile) => {
    setUserProfile(next);
    setStudentLevel(next.level);
    if (next.departments.length) setMyDepartments(next.departments);
  };
  useEffect(() => save('ir-tracked', tracked), [tracked]);
  useEffect(() => save('ir-alerts', alerts), [alerts]);
  useEffect(() => save('ir-level', studentLevel), [studentLevel]);
  useEffect(() => save('ir-saved-searches', savedSearches), [savedSearches]);
  useEffect(() => save('ir-checklists', checklists), [checklists]);
  useEffect(() => { save('ir-ui-v9', ui); document.documentElement.dataset.theme = ui.theme;
    document.documentElement.dataset.depth = ui.depth; }, [ui]);
  useEffect(() => save('ir-triage', triage), [triage]);
  useEffect(() => { save('ir-accent', accent);
    if (ui.theme === 'paper' || ui.theme === 'midnight') document.documentElement.style.setProperty('--accent', accent);
    else document.documentElement.style.removeProperty('--accent');
  }, [accent, ui.theme]);
  useEffect(() => { save('ir-font', fontSize); document.documentElement.style.setProperty('--fs', `${fontSize}px`); }, [fontSize]);
  useEffect(() => { save('ir-last-visit', Date.now()); }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 4200);
  }, []);
  showToastRef.current = showToast;

  const loadLive = useCallback(async (force = false, silent = false) => {
    if (checkingRef.current) return;
    if (!force) {
      const cache = load<CacheShape | null>('ir-cache-v4', null);
      if (cache && cache.listings?.length && isCacheFresh(cache.savedAt)) {
        setListings(cache.listings.map(enrichListing));
        setLastChecked(cache.fetchedAt);
        lastCheckedRef.current = cache.savedAt;
        setLoadError(false);
        setLiveInfo(`Live listings from ${cache.liveSources.length} sources, saved on this device. Radar keeps checking for new offers every 30 minutes while this page is open.`);
        return;
      }
    }
    checkingRef.current = true;
    setChecking(true);
    try {
      // 1) Pre-fetched data refreshed every 6h by GitHub Actions (fast, no CORS).
      const pre = await fetchListingsJson();
      const preAgeH = pre ? (Date.now() - new Date(pre.meta.updated_at).getTime()) / 3600000 : Infinity;
      if (pre && preAgeH < 36 && (!force || preAgeH < 6)) {
        const previousIds = load<string[]>('ir-seen-ids', []);
        const fresh = previousIds.length ? diffNewListings(previousIds, pre.listings) : [];
        save('ir-seen-ids', pre.listings.map((l) => l.id));
        setListings(pre.listings);
        setLastChecked(pre.meta.updated_at);
        lastCheckedRef.current = Date.now();
        setLoadError(false);
        if (fresh.length && (silent || force)) { setNewCount(fresh.length); showToast(`${fresh.length} new offers since last check`); }
        setLiveInfo(`Live: ${pre.meta.total} listings (${pre.meta.india} India, ${pre.meta.interns} internships) from ${Object.keys(pre.meta.sources).length} sources — auto-refreshed every 6 hours by GitHub Actions, last ${new Date(pre.meta.updated_at).toLocaleString('en-IN')}. Next refresh within 6 hours; page also re-checks every 30 minutes.`);
        return;
      }
      // 2) Fallback: live browser APIs.
      const r = await fetchAllListings();
      if (r.listings.length) {
        const previousIds = load<string[]>('ir-seen-ids', []);
        const fresh = previousIds.length ? diffNewListings(previousIds, r.listings) : [];
        save('ir-seen-ids', r.listings.map((l) => l.id));
        setListings(r.listings);
        setLastChecked(r.fetchedAt);
        lastCheckedRef.current = Date.now();
        setLoadError(false);
        if (fresh.length) {
          setNewCount(fresh.length);
          if (silent || force) showToast(`${fresh.length} new offer${fresh.length === 1 ? '' : 's'} found since last check`);
        }
        const direct = r.liveSources.filter((s) => COMPANY_BOARDS.some((b) => b.name === s)).length;
        const indiaCount = r.listings.filter((l) => l.india).length;
        setLiveInfo(`Live: ${r.listings.length} listings (${indiaCount} India / India-eligible) from ${r.liveSources.length} sources — ${direct} company career pages direct + global boards. Radar re-checks for new offers every 30 minutes and when you return to this tab.`);
        save('ir-cache-v4', {
          savedAt: Date.now(), fetchedAt: r.fetchedAt,
          liveSources: r.liveSources, failedSources: r.failedSources,
          listings: r.listings.map((l) => ({ ...l, description: l.description.slice(0, 500) })),
        } satisfies CacheShape);
      } else if (!silent) {
        setLoadError(true);
        setLiveInfo('Live sources did not respond — showing clearly labelled sample data instead. Check your connection and tap Refresh.');
      }
    } catch {
      if (!silent) {
        setLoadError(true);
        setLiveInfo('Live sources did not respond — showing clearly labelled sample data instead. Check your connection and tap Refresh.');
      }
    } finally { checkingRef.current = false; setChecking(false); }
  }, [showToast]);

  useEffect(() => { loadLive(); }, [loadLive]);

  // Auto-updating: poll every 30 min while open + refresh on tab focus if stale.
  useEffect(() => {
    const timer = window.setInterval(() => { loadLive(true, true); }, AUTO_REFRESH_MS);
    const onFocus = () => {
      if (document.visibilityState === 'visible' && shouldAutoRefresh(lastCheckedRef.current)) {
        loadLive(true, true);
      }
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadLive]);

  const profile: MatchProfile = useMemo(
    () => ({ departments: myDepartments, level: studentLevel, skillWeights: skillWeights(skillEntries) }),
    [myDepartments, studentLevel, skillEntries]);
  const results = useMemo(
    () => applyFilters(listings, filters, skills, Date.now(), studentLevel, myDepartments, skillWeights(skillEntries)),
    [listings, filters, skills, studentLevel, myDepartments, skillEntries]);
  const stats = useMemo(() => computeStats(listings, skills, Date.now(), profile), [listings, skills, profile]);
  const deptCounts = useMemo(() => departmentCounts(listings), [listings]);
  const toggleDepartment = (id: DepartmentId) => setMyDepartments((cur) =>
    cur.includes(id) ? cur.filter((d) => d !== id) : [...cur, id]);
  const companies = useMemo(() => companyCounts(listings).slice(0, 28), [listings]);
  const cities = useMemo(() => cityCounts(listings), [listings]);
  const soon = useMemo(() => closingSoon(listings, 7).slice(0, 5), [listings]);
  const sinceVisit = useMemo(
    () => newSinceLastVisit(listings, prevVisit).filter((l) => l.india).slice(0, 8),
    [listings, prevVisit]);
  const gaps = useMemo(
    () => skillGapRoadmap(results.slice(0, 40), skills), [results, skills]);
  const trackedIds = new Set(tracked.map((t) => t.listingId));
  const byId = useMemo(() => new Map(listings.map((l) => [l.id, l])), [listings]);
  const filtersActive = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  const compareList = compareIds.map((id) => byId.get(id)).filter((l): l is Listing => !!l);

  const toggleSave = (l: Listing) =>
    setTracked((t) => trackedIds.has(l.id) ? removeTracked(t, l.id) : upsertTracked(t, l.id, 'Saved'));

  const moveStage = (listingId: string, stage: Stage) => {
    const cur = tracked.find((x) => x.listingId === listingId);
    setTracked((items) => upsertTracked(items, listingId, stage));
    if (stage === 'Offer' && cur?.stage !== 'Offer') {
      celebrate(true);
      showToast('🎉 Offer! Badhai ho — check joining date in tracker');
    }
  };

  const toggleCompare = (l: Listing) => setCompareIds((ids) => {
    if (ids.includes(l.id)) return ids.filter((x) => x !== l.id);
    if (ids.length >= 3) { showToast('Compare holds up to 3 listings — remove one first'); return ids; }
    return [...ids, l.id];
  });

  async function shareListing(l: Listing) {
    const text = shareText(l);
    if (navigator.share) {
      try { await navigator.share({ title: `${l.title} at ${l.company}`, text, url: l.url }); return; }
      catch { /* cancelled — fall through to copy */ }
    }
    try { await navigator.clipboard.writeText(text); showToast('Link copied — paste it anywhere'); }
    catch { showToast(l.url); }
  }

  function exportCsv() {
    const blob = new Blob([trackedToCsv(tracked, byId)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'internshipradar-applications.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Applications exported as CSV');
  }

  const fmtChecked = lastChecked
    ? new Date(lastChecked).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : null;


  const setUi = (u: UiSettings) => setUiState(normalizeUi(u));
  const addSkill = (name: string) => {
    if (skills.includes(name)) { showToast(`${name} already in your skills`); return; }
    setSkills((cur) => [...cur, name]);
    showToast(`✓ ${name} added to your skills — match scores updated`);
  };
  const markApplied = (l: Listing) => {
    moveStage(l.id, 'Applied');
    showToast(`✓ Marked applied: ${l.title} at ${l.company}`);
  };
  function exportBackup() {
    const backup = makeBackup({
      tracked, checklists, alerts, savedSearches, triage, ui,
      profile: userProfile, skillEntries, followed,
    });
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'internshipradar-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
    showToast('Backup exported — import it on any device, no login needed');
  }
  async function importBackup(file: File) {
    const backup = parseBackup(await file.text());
    if (!backup) { showToast('That file is not an InternshipRadar backup'); return; }
    setTracked(backup.tracked);
    setChecklists(backup.checklists);
    setAlerts(backup.alerts as AlertRule[]);
    setSavedSearches(backup.savedSearches as SavedSearch[]);
    setTriage(backup.triage);
    setUiState(backup.ui);
    if (backup.profile) applyProfile({ ...EMPTY_PROFILE, ...(backup.profile as Partial<UserProfile>) });
    if (backup.skillEntries.length) setSkillEntries(backup.skillEntries as SkillEntry[]);
    setFollowed(backup.followed);
    showToast(`Backup imported (${backup.tracked.length} tracked applications)`);
  }
  const cardExtras = (l: Listing) => ({
    ui,
    profileName: userProfile.name,
    levelLabel: EDUCATION_LABELS[studentLevel],
    triageStatus: triageStatus(triage, l.id),
    onAddSkill: addSkill,
    onMarkApplied: markApplied,
    onSnooze: (x: Listing) => { setTriage((t) => v9Snooze(t, x.id)); showToast('⏰ Snoozed 24h — find it via Show Hidden/Snoozed'); },
    onHide: (x: Listing) => { setTriage((t) => v9Hide(t, x.id)); showToast('Hidden — restore anytime via Show Hidden/Snoozed'); },
    onRestore: (x: Listing) => { setTriage((t) => v9Restore(t, x.id)); showToast('Restored to your feed'); },
    showToast,
  });

  const ctx: Ctx = {
    lang, go, listings, results, filters, setFilters, stats, deptCounts,
    companies, cities, soon, sinceVisit, gaps,
    tracked, setTracked: (fn) => setTracked(fn), trackedIds, byId,
    alerts, setAlerts: (fn) => setAlerts(fn),
    savedSearches, setSavedSearches: (fn) => setSavedSearches(fn),
    checklists, setChecklists: (fn) => setChecklists(fn),
    compareIds, skills, setSkills, skillEntries, setSkillEntries,
    userProfile, applyProfile, studentLevel, setStudentLevel,
    myDepartments, toggleDepartment, profile,
    checking, loadError, liveInfo, fmtChecked,
    loadLive: (force) => { void loadLive(force); },
    showToast, setDetail, toggleSave, toggleCompare, shareListing, exportCsv,
    moveStage, followed, toggleFollow, prevVisit,
    theme: ui.theme === 'paper' ? 'light' : 'dark',
    setTheme: (t) => setUiState((cur) => ({ ...cur, theme: t === 'light' ? 'paper' : 'midnight' })),
    accent, setAccent, fontSize, setFontSize, installPrompt,
    ui, setUi, openCustomize: () => setShowCustomize(true),
    triage,
    triageHide: (id) => setTriage((t) => v9Hide(t, id)),
    triageSnooze: (id) => setTriage((t) => v9Snooze(t, id)),
    triageRestore: (id) => setTriage((t) => v9Restore(t, id)),
    markApplied, addSkill, exportBackup, importBackup, cardExtras,
  };
  const badges = { tracker: tracked.length, alerts: alerts.length };

  return (
    <div className="wrap">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="logo" href="#home" aria-label="InternshipRadar home">IR<span>.</span></a>
          <div>
            <h1><a href="#home" className="titlelink">InternshipRadar <span className="india">India</span></a></h1>
            <p className="tagline">{lang === 'hi' ? 'विभाग पहले · भारत पहले · कोई साइन-अप नहीं' : 'By department first · India-first · No sign-up'}</p>
          </div>
          <div className="topactions">
            <span className="livepill" role="status">
              <span className={`livedot ${checking ? 'checking' : ''}`} />
              {checking ? 'Checking…' : newCount > 0 ? `${newCount} new offers` : t(lang, 'liveRadar')}
            </span>
            <button className="themebtn" onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              aria-label="Toggle Hindi / English">{lang === 'en' ? 'हिंदी' : 'English'}</button>
            <button className="themebtn" onClick={() => setShowCustomize(true)}
              aria-label="Customize UI: theme, depth, card buttons">🎨 Customize UI</button>
          </div>
        </div>
        <TopNav page={page} lang={lang} badges={badges} />
      </header>

      {listings.some((l) => l.sample) && (
        <div className="demobanner" role="status">
          DEMO / SAMPLE DATA — live sources are still loading or were blocked by the browser.
          Sample cards are labelled SAMPLE and their links are not real openings.
        </div>
      )}
      <AnimatePresence mode="wait">
        <div key={page + (route.param ?? '')}>
          {page === 'home' && <Home ctx={ctx} />}
          {page === 'find' && <Find ctx={ctx} />}
          {page === 'departments' && <Departments ctx={ctx} />}
          {page === 'companies' && <Companies ctx={ctx} param={route.param} />}
          {page === 'tracker' && <Tracker ctx={ctx} />}
          {page === 'alerts' && <Alerts ctx={ctx} />}
          {page === 'guide' && <Guide ctx={ctx} />}
          {page === 'profile' && <ProfilePage ctx={ctx} />}
          {page === 'dashboard' && (
            <PageShell title={t(lang, 'dashboard')}>
              <Dashboard listings={listings} skills={skills} profile={profile}
                tracked={tracked} checklists={checklists} alerts={alerts}
                savedSearches={savedSearches} filters={filters}
                lastChecked={lastChecked} checking={checking}
                onRefresh={() => loadLive(true)} onOpen={setDetail}
                onGoFind={() => go('find')} />
            </PageShell>
          )}
        </div>
      </AnimatePresence>

      {stats.sources.length > 1 && page === 'home' && (
        <details className="sources">
          <summary>Where listings come from ({stats.sources.length} sources)</summary>
          <div className="sourcechips">
            {stats.sources.map((s) => (
              <span key={s.source} className={`chip ${s.direct ? 'on' : ''}`}>
                {s.direct ? 'Company-direct · ' : ''}{s.source} · {s.count}
              </span>
            ))}
          </div>
          <p className="sub">Company-direct = fetched straight from the company's own career page. Others are public job boards, linked back to source.</p>
        </details>
      )}

      {compareIds.length > 0 && !showCompare && (
        <div className="comparetray" role="region" aria-label="Compare tray">
          <span>{compareIds.length} selected to compare</span>
          <button className="bigbtn" disabled={compareIds.length < 2}
            onClick={() => setShowCompare(true)}>Compare now</button>
          <button className="clear" onClick={() => setCompareIds([])}>Clear</button>
        </div>
      )}

      {showCompare && compareList.length >= 2 && (
        <div className="modalback" onClick={() => setShowCompare(false)}>
          <div className="modal wide" onClick={(e) => e.stopPropagation()}>
            <h2>Compare listings</h2>
            <p className="sub">Stipend shown exactly as published. Eligibility inferred from posting text.</p>
            <div style={{ overflowX: 'auto' }}>
              <table className="compare">
                <tbody>
                  {compareListings(compareList, skills, profile).map((row) => (
                    <tr key={row.label}>
                      <th>{row.label}</th>
                      {row.values.map((v, i) => <td key={i}>{v}</td>)}
                    </tr>
                  ))}
                  <tr>
                    <th>Apply</th>
                    {compareList.map((l) => (
                      <td key={l.id}><a href={l.url} target="_blank" rel="noreferrer"
                        style={{ color: 'var(--accent)', fontWeight: 700 }}>Apply at {l.company}</a></td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="cardactions" style={{ marginTop: 16 }}>
              <button className="ghostbtn" onClick={() => setShowCompare(false)}>Close</button>
              <button className="savebtn" onClick={() => { setCompareIds([]); setShowCompare(false); }}>Clear compare</button>
            </div>
          </div>
        </div>
      )}

      {detail && (() => {
        const m = matchScore(detail, skills, profile);
        const d = daysUntil(detail.deadline);
        return (
          <div className="modalback" onClick={() => setDetail(null)}>
            <motion.div className="modal" onClick={(e) => e.stopPropagation()}
              initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}>
              <div className="badges">
                <span className="badge kind">{detail.kind === 'intern' ? 'INTERNSHIP' : detail.kind === 'entry' ? 'ENTRY LEVEL' : 'JOB'}</span>
                <span className="badge dept">{DEPARTMENTS.find((x) => x.id === departmentOf(detail))?.icon} {DEPARTMENT_LABELS[departmentOf(detail)]}</span>
                <EduBadge l={detail} />
                <span className="badge">{detail.source}</span>
                {detail.companyDirect && <span className="badge direct">COMPANY-DIRECT</span>}
                {isNewToday(detail.postedAt) && <span className="badge new">NEW TODAY</span>}
                {detail.sample && <span className="badge sample">SAMPLE</span>}
              </div>
              <h2>{detail.title}</h2>
              <div className="company">
                <a href={`#companies/${encodeURIComponent(detail.company)}`}
                  onClick={() => setDetail(null)}>{detail.company}</a>
                {' '}
                <button className="linkbtn" onClick={() => toggleFollow(detail.company)}>
                  {followed.includes(detail.company) ? '★ Following' : '☆ Follow company'}
                </button>
              </div>
              <div className="meta" style={{ margin: '8px 0' }}>
                <span>{detail.location}</span>
                <span>{MODE_LABEL[detail.workMode ?? 'onsite']}</span>
                {detail.durationMonths ? <span>{detail.durationMonths} months</span> : null}
                {detail.stipend && <span>Stipend: {detail.stipend}</span>}
                {detail.postedAt && <span>Posted {new Date(detail.postedAt).toLocaleDateString('en-IN')}</span>}
                {detail.deadline && <span>Deadline {new Date(detail.deadline).toLocaleDateString('en-IN')}
                  {d !== null && d >= 0 ? ` (${d === 0 ? 'today' : `${d} days left`})` : ''}</span>}
              </div>
              <p className="sub">
                Eligibility (inferred): {(detail.education ?? []).map((e) => EDUCATION_LABELS[e]).join(', ') || 'not stated in posting'}
                {studentLevel !== 'any' && (eligibleFor(studentLevel, detail)
                  ? ` — open to ${EDUCATION_LABELS[studentLevel]} students`
                  : ` — may need a higher level than ${EDUCATION_LABELS[studentLevel]}`)}
                . Always confirm on the official posting.
              </p>
              <div className="matchrow">
                <div className="matchbar"><i style={{ width: `${m.score}%` }} /></div>
                <div className="matchpct">{m.score}% match</div>
              </div>
              <p className="sub">
                Department (inferred): {DEPARTMENT_LABELS[m.department]}
                {myDepartments.length
                  ? m.departmentFit ? ' — in your department ✓' : ' — outside your picked department'
                  : ''}. Match breakdown: department {m.breakdown.department}/40 · skills {m.breakdown.skills}/35 ·
                education {m.breakdown.education}/15 · location/work-mode {m.breakdown.location}/10.
              </p>
              <p><b>Skills you already have:</b> {m.matched.join(', ') || '—'}</p>
              <p><b>Skills to learn for this role:</b> {m.missing.join(', ') || 'none — full match'}</p>
              <p style={{ color: 'var(--muted)' }}>{detail.description.slice(0, 600)}{detail.description.length > 600 ? '…' : ''}</p>
              <div className="cardactions">
                <button className="ghostbtn" onClick={() => setDetail(null)}>Close</button>
                <button className={`savebtn ${trackedIds.has(detail.id) ? 'saved' : ''}`} onClick={() => toggleSave(detail)}>
                  {trackedIds.has(detail.id) ? t(lang, 'saved') : t(lang, 'save')}
                </button>
                <button className={`savebtn ${compareIds.includes(detail.id) ? 'incompare' : ''}`}
                  onClick={() => toggleCompare(detail)}>{t(lang, 'compare')}</button>
                <button className="savebtn" onClick={() => shareListing(detail)}>{t(lang, 'share')}</button>
                <a className="savebtn" style={{ textDecoration: 'none' }} href={whatsAppShareUrl(detail)} target="_blank" rel="noreferrer">WhatsApp</a>
                <a className="applybtn" href={detail.url} target="_blank" rel="noreferrer">{t(lang, 'apply')} · {detail.source}</a>
              </div>
            </motion.div>
          </div>
        );
      })()}

      {showCustomize && <Customize ctx={ctx} onClose={() => setShowCustomize(false)} />}

      <AnimatePresence>
        {toast && (
          <motion.div className="toast" role="status"
            initial={{ opacity: 0, y: 24, x: '-50%' }} animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 12, x: '-50%' }} transition={{ type: 'spring', stiffness: 320, damping: 28 }}>
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      <p className="footer">
        Live data: {COMPANY_BOARDS.length} Indian company career pages (Greenhouse · Lever · Ashby · SmartRecruiters)
        + Remotive · Arbeitnow · Jobicy · RemoteOK — public APIs, linked back to source.
        While open, Radar checks for new offers every 30 minutes and when you return to the tab.
        Department + eligibility tags are inferred from posting function/title/text — confirm on the official page.
        Sample cards are always labelled. Your skills, saves and alerts stay on this device.
      </p>
      <BottomNav page={page} lang={lang} badges={badges} />
    </div>
  );
}
