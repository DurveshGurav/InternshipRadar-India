// v8 hash routing — no router dependency, works on GitHub Pages + file tester.
export const PAGES = [
  'home', 'find', 'departments', 'dashboard', 'profile',
  'tracker', 'alerts', 'companies', 'guide',
] as const;
export type Page = typeof PAGES[number];

export interface Route { page: Page; param: string | null }

/** Parse "#find", "#companies/Swiggy", "#dashboard" (legacy tabs still work). */
export function parseHash(hash: string): Route {
  const raw = (hash || '').replace(/^#\/?/, '').trim();
  if (!raw) return { page: 'home', param: null };
  const [head, ...rest] = raw.split('/');
  const page = (PAGES as readonly string[]).includes(head) ? (head as Page) : 'home';
  const param = rest.length ? decodeURIComponent(rest.join('/')) : null;
  return { page, param };
}

export function hashFor(page: Page, param?: string | null): string {
  return param ? `#${page}/${encodeURIComponent(param)}` : `#${page}`;
}

export function navigate(page: Page, param?: string | null): void {
  const h = hashFor(page, param);
  if (location.hash === h) window.scrollTo({ top: 0, behavior: 'smooth' });
  else location.hash = h;
}
