import { useRef } from 'react';
import { motion } from 'framer-motion';
import { Ctx } from './ctx';
import { THEMES, DEPTHS, CARD_BUTTONS, toggleCardButton } from '../lib/v9';

/** 🎨 Customize UI — themes, depth modes, pinned card buttons, JSON backup. */
export default function Customize({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const { ui, setUi } = ctx;
  return (
    <div className="modalback" onClick={onClose}>
      <motion.div className="modal wide" onClick={(e) => e.stopPropagation()}
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        role="dialog" aria-label="Customize UI">
        <h2>🎨 Customize UI</h2>
        <p className="sub">Saved on this device (localStorage) — no sign-up, ever.</p>

        <h3 className="custhead">Theme</h3>
        <div className="custgrid" role="radiogroup" aria-label="Theme">
          {THEMES.map((th) => (
            <button key={th.id} role="radio" aria-checked={ui.theme === th.id}
              className={`custopt theme-${th.id} ${ui.theme === th.id ? 'on' : ''}`}
              onClick={() => setUi({ ...ui, theme: th.id })}>
              <span className="themeswatch" aria-hidden />
              {th.label}{ui.theme === th.id ? ' ✓' : ''}
            </button>
          ))}
        </div>

        <h3 className="custhead">UI depth</h3>
        <div className="custgrid" role="radiogroup" aria-label="UI depth mode">
          {DEPTHS.map((d) => (
            <button key={d.id} role="radio" aria-checked={ui.depth === d.id}
              className={`custopt ${ui.depth === d.id ? 'on' : ''}`}
              onClick={() => setUi({ ...ui, depth: d.id })}>
              {d.label}<small>{d.hint}</small>{ui.depth === d.id ? ' ✓' : ''}
            </button>
          ))}
        </div>
        <p className="sub">Flat Minimal also honours your device's reduced-motion setting everywhere.</p>

        <h3 className="custhead">⚙️ Card Buttons — pick your top 3 pinned</h3>
        <div className="custgrid" aria-label="Pinned card buttons">
          {CARD_BUTTONS.map((b) => {
            const idx = ui.cardButtons.indexOf(b.id);
            return (
              <button key={b.id} aria-pressed={idx >= 0}
                className={`custopt ${idx >= 0 ? 'on' : ''}`}
                onClick={() => setUi({ ...ui, cardButtons: toggleCardButton(ui.cardButtons, b.id) })}>
                {idx >= 0 ? `${idx + 1}. ` : ''}{b.label}
              </button>
            );
          })}
        </div>
        <p className="sub">Pinned buttons appear on every listing card. Picking a 4th drops the oldest.
          Referrer / stipend buttons are honest link-outs (LinkedIn people search, AmbitionBox) — nothing is scraped.</p>

        <h3 className="custhead">⌨️ Keyboard shortcuts (Find page)</h3>
        <p className="sub"><kbd>J</kbd>/<kbd>K</kbd> next/prev card · <kbd>F</kbd> flip for intel ·
          <kbd>S</kbd> save · <kbd>A</kbd> apply</p>

        <h3 className="custhead">💾 Backup — move devices without logging in</h3>
        <div className="cardactions">
          <button className="bigbtn pushbtn" onClick={ctx.exportBackup}>Export JSON Backup</button>
          <button className="ghostbtn" onClick={() => fileRef.current?.click()}>Import JSON Backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            aria-label="Import JSON backup file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) ctx.importBackup(f);
              e.target.value = '';
            }} />
          <button className="ghostbtn" onClick={onClose}>Done</button>
        </div>
        <p className="sub">Backup includes tracker, checklists, alerts, saved searches, triage,
          profile, skills, followed companies and these UI settings.</p>
      </motion.div>
    </div>
  );
}
