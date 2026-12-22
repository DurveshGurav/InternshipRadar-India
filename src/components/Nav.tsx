import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Page } from '../lib/routing';
import { Lang, t, StringKey } from '../lib/i18n';

export const NAV_ITEMS: { page: Page; icon: string; key: StringKey }[] = [
  { page: 'home', icon: '🏠', key: 'home' },
  { page: 'find', icon: '🔍', key: 'find' },
  { page: 'departments', icon: '🧭', key: 'departments' },
  { page: 'dashboard', icon: '📊', key: 'dashboard' },
  { page: 'companies', icon: '🏢', key: 'companies' },
  { page: 'tracker', icon: '📌', key: 'tracker' },
  { page: 'alerts', icon: '🔔', key: 'alerts' },
  { page: 'profile', icon: '⭐', key: 'profile' },
  { page: 'guide', icon: '🗺️', key: 'guide' },
];

export function TopNav({ page, lang, badges }: {
  page: Page; lang: Lang; badges: Partial<Record<Page, number>>;
}) {
  return (
    <nav className="topnav" aria-label="Main">
      {NAV_ITEMS.map((n) => (
        <a key={n.page} href={`#${n.page}`} className={page === n.page ? 'on' : ''}
          aria-current={page === n.page ? 'page' : undefined}>
          <span aria-hidden>{n.icon}</span> {t(lang, n.key)}
          {!!badges[n.page] && <span className="tabcount">{badges[n.page]}</span>}
          {page === n.page && <motion.i layoutId="nav-underline" className="navline" />}
        </a>
      ))}
    </nav>
  );
}

const BOTTOM: { page: Page; icon: string; key: StringKey }[] = [
  { page: 'home', icon: '🏠', key: 'home' },
  { page: 'find', icon: '🔍', key: 'find' },
  { page: 'dashboard', icon: '📊', key: 'dashboard' },
  { page: 'profile', icon: '⭐', key: 'profile' },
];
const MORE: { page: Page; icon: string; key: StringKey }[] = [
  { page: 'departments', icon: '🧭', key: 'departments' },
  { page: 'companies', icon: '🏢', key: 'companies' },
  { page: 'tracker', icon: '📌', key: 'tracker' },
  { page: 'alerts', icon: '🔔', key: 'alerts' },
  { page: 'guide', icon: '🗺️', key: 'guide' },
];

export function BottomNav({ page, lang, badges }: {
  page: Page; lang: Lang; badges: Partial<Record<Page, number>>;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MORE.some((m) => m.page === page);
  return (
    <>
      <AnimatePresence>
        {moreOpen && (
          <motion.div className="moresheet" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 30 }}>
            {MORE.map((n) => (
              <a key={n.page} href={`#${n.page}`} className={page === n.page ? 'on' : ''}
                onClick={() => setMoreOpen(false)}>
                <span aria-hidden>{n.icon}</span> {t(lang, n.key)}
                {!!badges[n.page] && <span className="tabcount">{badges[n.page]}</span>}
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <nav className="bottomnav" aria-label="Main mobile">
        {BOTTOM.map((n) => (
          <a key={n.page} href={`#${n.page}`} className={page === n.page ? 'on' : ''}
            aria-current={page === n.page ? 'page' : undefined} onClick={() => setMoreOpen(false)}>
            <span className="bicon" aria-hidden>{n.icon}</span>
            <span>{n.page === 'find' ? (lang === 'hi' ? 'खोजो' : 'Find')
              : n.page === 'profile' ? (lang === 'hi' ? 'प्रोफ़ाइल' : 'Profile')
              : t(lang, n.key)}</span>
          </a>
        ))}
        <button className={moreActive || moreOpen ? 'on' : ''} aria-expanded={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}>
          <span className="bicon" aria-hidden>☰</span><span>{t(lang, 'more')}</span>
        </button>
      </nav>
    </>
  );
}
