import { useEffect, useMemo, useRef, useState } from 'react';
import { celebrate } from '../components/ui';
import { cloudSyncEnabled } from '../lib/supabase';
import {
  Listing, TrackedItem, DEPARTMENTS, DEPARTMENT_LABELS, DepartmentId,
  EDUCATION_LABELS, EducationLevel, CITIES, matchScore, newSinceLastVisit,
  skillGapRoadmap, MatchProfile,
} from '../lib/engine';
import {
  UserProfile, SkillEntry, PROFICIENCIES, SKILL_CATEGORIES, SkillCategory,
  Proficiency, makeSkill, upsertSkill, removeSkill, skillsFromResume,
  suggestedSkills, skillWeight, skillStrength, topSkills, skillWeights,
  profileCompleteness, readinessScore, profileTips, actionNeeded, timeAgo,
  exportProfile, importProfile, categoryOfSkill,
} from '../lib/profile';

interface Props {
  profile: UserProfile;
  setProfile: (p: UserProfile) => void;
  skills: SkillEntry[];
  setSkills: (s: SkillEntry[]) => void;
  listings: Listing[];
  tracked: TrackedItem[];
  prevVisit: number | null;
  onOpen: (l: Listing) => void;
  onGoTracker: () => void;
  showToast: (m: string) => void;
}

const LEVELS: EducationLevel[] = ['12th', 'diploma', 'degree', 'pg', 'any'];
const LANGS = ['English', 'Hindi', 'Marathi', 'Tamil', 'Telugu', 'Kannada', 'Bengali', 'Gujarati', 'Punjabi', 'Malayalam'];

export default function ProfileHub(p: Props) {
  const { profile, setProfile, skills, setSkills } = p;
  const [newSkill, setNewSkill] = useState('');
  const [newCat, setNewCat] = useState<SkillCategory>('Technical');
  const [resume, setResume] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<UserProfile>) => setProfile({ ...profile, ...patch });

  const comp = profileCompleteness(profile, skills);
  const celebratedRef = useRef(false);
  useEffect(() => {
    if (comp.pct >= 100 && !celebratedRef.current) {
      celebratedRef.current = true; celebrate(true);
      p.showToast('Profile 100% complete 🎉');
    }
    if (comp.pct < 100) celebratedRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comp.pct]);
  const readiness = readinessScore(profile, skills);
  const strength = skillStrength(skills);
  const tips = profileTips(profile, skills);
  const byId = useMemo(() => new Map(p.listings.map((l) => [l.id, l])), [p.listings]);
  const actions = useMemo(() => actionNeeded(p.tracked, byId), [p.tracked, byId]);
  const matchProfile: MatchProfile = useMemo(() => ({
    departments: profile.departments, level: profile.level,
    preferredWorkMode: profile.workModePref, skillWeights: skillWeights(skills),
  }), [profile.departments, profile.level, profile.workModePref, skills]);
  const skillNames = skills.map((s) => s.name);
  const best = useMemo(() => p.listings
    .map((l) => ({ l, m: matchScore(l, skillNames, matchProfile) }))
    .sort((a, b) => Number(b.l.india) - Number(a.l.india) || b.m.score - a.m.score)
    .slice(0, 6), [p.listings, skills, matchProfile]); // eslint-disable-line
  const fresh = useMemo(() => newSinceLastVisit(p.listings, p.prevVisit)
    .map((l) => ({ l, m: matchScore(l, skillNames, matchProfile) }))
    .filter((x) => x.m.score >= 50)
    .sort((a, b) => b.m.score - a.m.score).slice(0, 6), [p.listings, p.prevVisit, skills, matchProfile]); // eslint-disable-line
  const gaps = useMemo(
    () => skillGapRoadmap(best.map((x) => x.l).concat(p.listings.slice(0, 40)), skillNames),
    [best, p.listings, skills]); // eslint-disable-line
  const suggested = suggestedSkills(profile.departments, skills);

  const addSkill = (name: string, cat?: SkillCategory) => {
    if (!name.trim()) return;
    setSkills(upsertSkill(skills, makeSkill(name.trim(), cat ?? categoryOfSkill(name))));
    setNewSkill('');
    p.showToast(`${name.trim()} added to your skills`);
  };
  const patchSkill = (name: string, patch: Partial<SkillEntry>) =>
    setSkills(skills.map((s) => (s.name === name ? { ...s, ...patch } : s)));

  const field = (label: string, node: React.ReactNode) => (
    <label className="pfield"><span>{label}</span>{node}</label>
  );
  const text = (key: keyof UserProfile, ph: string, type = 'text') => (
    <input type={type} placeholder={ph} value={String(profile[key] ?? '')}
      onChange={(e) => set({ [key]: e.target.value } as Partial<UserProfile>)} />
  );

  return (
    <div className="profilehub">
      {/* Header: completeness + readiness */}
      <section className="panel hubhead" aria-label="Profile summary">
        <div>
          <h2>{profile.name ? `Namaste, ${profile.name.split(' ')[0]} 👋` : 'Your personal hub'}</h2>
          <p>Your personal hub — details, skills (main), offer timing and next actions.
             Everything stays on this device only. No account, nothing uploaded.</p>
          <div className="hubscores">
            <div><b>{comp.pct}%</b><span>profile complete</span>
              <div className="progress"><i style={{ width: `${comp.pct}%` }} /></div></div>
            <div><b>{readiness}%</b><span>application readiness</span>
              <div className="progress"><i style={{ width: `${readiness}%` }} /></div></div>
            <div><b>{strength}%</b><span>skill strength ({skills.length} skills)</span>
              <div className="progress"><i style={{ width: `${strength}%` }} /></div></div>
          </div>
          {comp.missing.length > 0 &&
            <p className="sub">Still missing: {comp.missing.slice(0, 5).join(' · ')}{comp.missing.length > 5 ? ` +${comp.missing.length - 5} more` : ''}</p>}
        </div>
      </section>

      {/* Action needed */}
      {actions.length > 0 && (
        <section className="panel actionpanel" aria-label="Action needed">
          <h2>⏰ Action needed ({actions.length})</h2>
          {actions.map((a) => (
            <div className="actionrow" key={`${a.kind}-${a.listingId}`}>
              <span className={`badge ${a.urgency >= 3 ? 'urgent' : 'soon'}`}>{a.kind.replace('-', ' ')}</span>
              <div><b>{a.title}</b>{a.company ? ` · ${a.company}` : ''}<br /><span>{a.message}</span></div>
              <button className="ghostbtn" onClick={p.onGoTracker}>Open tracker</button>
            </div>
          ))}
        </section>
      )}

      {/* SKILLS — MAIN */}
      <section className="panel skillspanel" aria-label="My skills">
        <h2>⭐ My Skills <span className="sub">— the main section. Skills drive your match % (proficiency + experience count).</span></h2>
        {topSkills(skills, 5).length > 0 && (
          <p className="sub">Top skills: {topSkills(skills, 5).map((s) =>
            `${s.name} (${s.proficiency}${s.experienceMonths ? `, ${s.experienceMonths} mo` : ''})`).join(' · ')}</p>
        )}
        <div className="addskillrow">
          <input type="text" placeholder="Add a skill you know… e.g. Excel, Python, Tally, Video Editing"
            value={newSkill} onChange={(e) => setNewSkill(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') addSkill(newSkill, newCat); }} />
          <select aria-label="Skill category" value={newCat}
            onChange={(e) => setNewCat(e.target.value as SkillCategory)}>
            {SKILL_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <button className="bigbtn" onClick={() => addSkill(newSkill, newCat)}>Add skill</button>
        </div>

        {suggested.length > 0 && (
          <div>
            <p className="sub" style={{ marginBottom: 6 }}>
              Suggested for {profile.departments.map((d) => DEPARTMENT_LABELS[d]).join(', ') || 'your department'} — tap to add:</p>
            <div className="skillline">
              {suggested.map((s) => (
                <button key={s} className="chip" onClick={() => addSkill(s)}>+ {s}</button>
              ))}
            </div>
          </div>
        )}

        {skills.length === 0
          ? <div className="empty">No skills yet — add your first skill above, or paste your resume below.</div>
          : SKILL_CATEGORIES.map((cat) => {
              const rows = skills.filter((s) => s.category === cat);
              if (!rows.length) return null;
              return (
                <div key={cat} className="skillcat">
                  <h3>{cat} skills ({rows.length})</h3>
                  {rows.map((s) => (
                    <div className="skillrow" key={s.name}>
                      <div className="skillmain">
                        <b>{s.name}</b>
                        <span className="badge edu">{Math.round(skillWeight(s) * 100)}% weight in match</span>
                        {s.certificate && <span className="badge kind">CERTIFIED</span>}
                        <button className="skillremove" aria-label={`Remove ${s.name}`}
                          onClick={() => setSkills(removeSkill(skills, s.name))}>✕</button>
                      </div>
                      <div className="skillcontrols">
                        <label>Level
                          <select value={s.proficiency} aria-label={`${s.name} proficiency`}
                            onChange={(e) => patchSkill(s.name, { proficiency: e.target.value as Proficiency })}>
                            {PROFICIENCIES.map((x) => <option key={x}>{x}</option>)}
                          </select></label>
                        <label>Experience (months)
                          <input type="number" min={0} max={120} value={s.experienceMonths}
                            aria-label={`${s.name} experience months`}
                            onChange={(e) => patchSkill(s.name, { experienceMonths: Math.max(0, Number(e.target.value) || 0) })} /></label>
                        <label className="proof">Project proof link / note
                          <input type="text" placeholder="github.com/… or project name" value={s.proof}
                            onChange={(e) => patchSkill(s.name, { proof: e.target.value })} /></label>
                        <label className="certcheck">
                          <input type="checkbox" checked={s.certificate}
                            onChange={(e) => patchSkill(s.name, { certificate: e.target.checked })} />
                          Certificate</label>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}

        <div className="resumebox">
          <h3>Paste resume → auto-fill skills</h3>
          <textarea placeholder="Paste resume text here… skills are picked out on this device, nothing is uploaded."
            value={resume} onChange={(e) => setResume(e.target.value)} />
          <div className="settingsrow" style={{ margin: '0 0 10px' }}>
            <label className="ghostbtn" style={{ cursor: 'pointer' }}>
              📄 Upload resume (.txt)
              <input type="file" accept=".txt,text/plain" hidden onChange={async (e) => {
                const f = e.target.files?.[0]; e.target.value = '';
                if (!f) return;
                const text = await f.text();
                setResume(text);
                const next = skillsFromResume(text, skills);
                setSkills(next);
                p.showToast(next.length > skills.length
                  ? `${next.length - skills.length} skills added from ${f.name}`
                  : 'No new known skills found in that file');
              }} />
            </label>
            <span className="sub">PDF upload is on the roadmap — for now export your resume as .txt, or paste the text below. File is read on this device only.</span>
          </div>
          <button className="ghostbtn" onClick={() => {
            const next = skillsFromResume(resume, skills);
            const added = next.length - skills.length;
            setSkills(next);
            p.showToast(added ? `${added} skills added from resume` : 'No new known skills found in that text');
          }}>Extract skills from resume</button>
        </div>

        {gaps.length > 0 && (
          <div>
            <h3>Skill-gap roadmap — learn next for your department</h3>
            {gaps.map((g, i) => (
              <div className="gaprow" key={g.skill}>
                <span className="skill">{i + 1}. {g.skill}</span>
                <span className="bar"><i style={{ width: `${Math.min(100, g.share * 2)}%` }} /></span>
                <span className="n">{g.count} listings ask · {g.share}%</span>
                <button className="ghostbtn" onClick={() => addSkill(g.skill)}>I know this</button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Best matches + new matching */}
      <section className="panel" aria-label="Best matches for your profile">
        <h2>Best matches for your profile</h2>
        {best.length === 0 ? <p>Add department + skills to see matches.</p> : best.map(({ l, m }) => (
          <button key={l.id} className="matchline" onClick={() => p.onOpen(l)}>
            <span className="dashtop-score">{m.score}%</span>
            <span><b>{l.title}</b><br /><small>{l.company} · {l.location} · offer came {timeAgo(l.postedAt)}
              {l.deadline ? ` · deadline ${new Date(l.deadline).toLocaleDateString('en-IN')}` : ''}</small></span>
          </button>
        ))}
        {fresh.length > 0 && <>
          <h3 style={{ marginTop: 16 }}>New offers matching your skills since last visit</h3>
          {fresh.map(({ l, m }) => (
            <button key={l.id} className="matchline" onClick={() => p.onOpen(l)}>
              <span className="dashtop-score">{m.score}%</span>
              <span><b>{l.title}</b><br /><small>{l.company} · came {timeAgo(l.postedAt)} · you have: {m.matched.join(', ') || 'department fit'}</small></span>
            </button>
          ))}
        </>}
      </section>

      {/* Personal details */}
      <section className="panel" aria-label="My details">
        <h2>My details</h2>
        <p>Used only to personalise matches on this device. Export/import to move phones.</p>
        <div className="pgrid">
          {field('Full name', text('name', 'Your name'))}
          {field('Email', text('email', 'you@example.com', 'email'))}
          {field('Phone / WhatsApp', text('phone', '98XXXXXXXX', 'tel'))}
          {field('Your city', text('city', 'e.g. Pune'))}
          {field('College / institute', text('college', 'College name'))}
          {field('Course / branch', text('course', 'e.g. BTech CSE / Diploma Mechanical / 12th Science'))}
          {field('Graduation year', text('graduationYear', 'e.g. 2027'))}
          {field('CGPA / percentage (optional)', text('score', 'e.g. 8.2 CGPA / 86%'))}
          {field('GitHub link', text('github', 'github.com/you'))}
          {field('LinkedIn link', text('linkedin', 'linkedin.com/in/you'))}
          {field('Portfolio link', text('portfolio', 'your-site.com'))}
          {field('Min stipend ₹/month (0 = any)', (
            <input type="number" min={0} step={1000} value={profile.minStipend}
              onChange={(e) => set({ minStipend: Math.max(0, Number(e.target.value) || 0) })} />
          ))}
        </div>

        <h3>I am a:</h3>
        <div className="levelrow" style={{ margin: 0 }}>
          {LEVELS.map((level) => (
            <button key={level} className={`levelbtn ${profile.level === level ? 'on' : ''}`}
              onClick={() => set({ level })}>{EDUCATION_LABELS[level]}</button>
          ))}
        </div>

        <h3>My department (main category)</h3>
        <div className="skillline">
          {DEPARTMENTS.filter((d) => d.id !== 'other').map((d) => (
            <button key={d.id} aria-pressed={profile.departments.includes(d.id)}
              className={`chip ${profile.departments.includes(d.id) ? 'on' : ''}`}
              onClick={() => set({
                departments: profile.departments.includes(d.id)
                  ? profile.departments.filter((x) => x !== d.id)
                  : [...profile.departments, d.id as DepartmentId],
              })}>
              {profile.departments.includes(d.id) ? '✓ ' : ''}{d.icon} {d.label}
            </button>
          ))}
        </div>

        <h3>Languages I speak</h3>
        <div className="skillline">
          {LANGS.map((lang) => (
            <button key={lang} className={`chip ${profile.languages.includes(lang) ? 'on' : ''}`}
              onClick={() => set({
                languages: profile.languages.includes(lang)
                  ? profile.languages.filter((x) => x !== lang) : [...profile.languages, lang],
              })}>{profile.languages.includes(lang) ? '✓ ' : ''}{lang}</button>
          ))}
        </div>

        <h3>Availability &amp; preferences</h3>
        <div className="pgrid">
          {field('When can you start?', (
            <select value={profile.availability}
              onChange={(e) => set({ availability: e.target.value as UserProfile['availability'] })}>
              <option value="">Not set</option>
              <option value="immediate">Immediately</option>
              <option value="from-date">From a date</option>
            </select>
          ))}
          {profile.availability === 'from-date' && field('Available from', (
            <input type="date" value={profile.availableFrom}
              onChange={(e) => set({ availableFrom: e.target.value })} />
          ))}
          {field('Duration you can do (months)', (
            <input type="number" min={0} max={24} value={profile.durationMonths}
              onChange={(e) => set({ durationMonths: Math.max(0, Number(e.target.value) || 0) })} />
          ))}
          {field('Work preference', (
            <select value={profile.workModePref}
              onChange={(e) => set({ workModePref: e.target.value as UserProfile['workModePref'] })}>
              <option value="all">Any (WFH / Hybrid / On-site)</option>
              <option value="remote">Work from home</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site</option>
            </select>
          ))}
        </div>
        <p className="sub">Preferred cities:</p>
        <div className="skillline">
          {CITIES.map((city) => (
            <button key={city} className={`chip ${profile.preferredCities.includes(city) ? 'on' : ''}`}
              onClick={() => set({
                preferredCities: profile.preferredCities.includes(city)
                  ? profile.preferredCities.filter((x) => x !== city) : [...profile.preferredCities, city],
              })}>{profile.preferredCities.includes(city) ? '✓ ' : ''}{city}</button>
          ))}
        </div>

        <div className="settingsrow">
          <button className="ghostbtn" onClick={() => {
            const blob = new Blob([exportProfile(profile, skills)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'internshipradar-profile.json';
            a.click(); URL.revokeObjectURL(a.href);
            p.showToast('Profile exported as JSON');
          }}>Export profile (JSON)</button>
          <button className="ghostbtn" onClick={() => fileRef.current?.click()}>Import profile</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const parsed = importProfile(await f.text());
              if (parsed) {
                setProfile(parsed.profile); setSkills(parsed.skills);
                p.showToast('Profile imported');
              } else p.showToast('That file is not an InternshipRadar profile export');
              e.target.value = '';
            }} />
          <span className="sub">🔒 Privacy: profile + skills are stored only in this browser (localStorage). Export to back up.</span>
        </div>
      </section>

      <section className="panel" aria-label="Cloud sync">
        <h2>☁️ Cloud sync</h2>
        <p>{cloudSyncEnabled()
          ? 'Supabase keys detected in this build — sync wiring is scaffolded; your data still saves locally first.'
          : 'Cloud sync: connect your Supabase keys (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY at build time) to sync this profile across devices. Until then everything stays safely in this browser — export JSON above to back up. No fake backend, no account needed.'}</p>
      </section>

      <section className="panel" aria-label="Profile tips">
        <h2>Helping tips</h2>
        <ul className="tipslist">{tips.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
    </div>
  );
}
