import { Ctx, ACCENTS } from '../components/ctx';
import { PageShell } from '../components/ui';
import ProfileHub from './ProfileHub';
import { t } from '../lib/i18n';

export default function ProfilePage({ ctx }: { ctx: Ctx }) {
  return (
    <PageShell title={t(ctx.lang, 'profile')}>
      <ProfileHub
        profile={{ ...ctx.userProfile, level: ctx.studentLevel,
          departments: ctx.userProfile.departments.length ? ctx.userProfile.departments : ctx.myDepartments }}
        setProfile={ctx.applyProfile}
        skills={ctx.skillEntries} setSkills={ctx.setSkillEntries}
        listings={ctx.listings} tracked={ctx.tracked} prevVisit={ctx.prevVisit}
        onOpen={ctx.setDetail} onGoTracker={() => ctx.go('tracker')}
        showToast={ctx.showToast} />
      <div className="panel">
        <h2>Appearance</h2>
        <div className="settingsrow">
          <span>Theme</span>
          <button className={`ghostbtn ${ctx.theme === 'light' ? 'on' : ''}`} onClick={() => ctx.setTheme('light')}>Light</button>
          <button className={`ghostbtn ${ctx.theme === 'dark' ? 'on' : ''}`} onClick={() => ctx.setTheme('dark')}>Dark</button>
          <span style={{ marginLeft: 12 }}>Accent</span>
          {ACCENTS.map((c) => (
            <button key={c} aria-label={`accent ${c}`} className={`swatch ${ctx.accent === c ? 'on' : ''}`}
              style={{ background: c }} onClick={() => ctx.setAccent(c)} />
          ))}
          <span style={{ marginLeft: 12 }}>Text size</span>
          <button className="ghostbtn" onClick={() => ctx.setFontSize(Math.max(14, ctx.fontSize - 1))}>A−</button>
          <button className="ghostbtn" onClick={() => ctx.setFontSize(Math.min(20, ctx.fontSize + 1))}>A+</button>
          {ctx.installPrompt && (
            <button className="ghostbtn" onClick={ctx.installPrompt}>📲 {t(ctx.lang, 'installApp')}</button>
          )}
        </div>
      </div>
    </PageShell>
  );
}
