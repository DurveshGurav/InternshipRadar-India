// v8 Supabase scaffold — OPTIONAL cloud sync, honest no-op without keys.
// Nothing here fakes a backend: without VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
// the app stays 100% local (localStorage), exactly like v7.
// To enable later: create a free Supabase project, add the two env vars at
// build time, and implement push/pull against a `profiles` table (RLS on).
// We deliberately do NOT bundle @supabase/supabase-js until keys exist —
// it would add ~100KB to every student's download for zero function today.

export interface SupabaseConfig { url: string; anonKey: string }

export function supabaseConfig(
  env: Record<string, string | undefined> = (import.meta as { env?: Record<string, string | undefined> }).env ?? {},
): SupabaseConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return null;
  } catch { return null; }
  return { url, anonKey };
}

export const cloudSyncEnabled = (): boolean => supabaseConfig() !== null;

/** No-op local fallback: resolves false when cloud sync is not configured. */
export async function syncProfileToCloud(_profileJson: string): Promise<boolean> {
  const cfg = supabaseConfig();
  if (!cfg) return false; // local-only mode — caller keeps localStorage copy
  // Real implementation lands when keys are provided (see header). Until then
  // we report not-synced rather than pretending.
  return false;
}
