// Minimal Supabase REST helpers (no SDK needed for public catalogue reads).
export const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function sbHeaders(): Record<string, string> {
  if (!SB_KEY) return {};
  // New publishable keys (sb_publishable_…) go in `apikey` only; legacy anon JWTs also need Authorization.
  return SB_KEY.startsWith('sb_') ? { apikey: SB_KEY } : { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
}
