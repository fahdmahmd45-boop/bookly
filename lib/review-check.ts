import { SB_URL, SB_KEY } from '@/lib/supabase';

// Shared by /api/reviews (one review) and /api/reviews/import (reviews brought from another reading app).
export const hits = new Map<string, number[]>();
export function limited(key: string, max: number) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < 600_000);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > max;
}

export async function userFromToken(token: string) {
  if (!token || !SB_URL || !SB_KEY) return null;
  const r = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (!r.ok) return null;
  const u = await r.json();
  return u && u.id ? (u.id as string) : null;
}

// Free abuse filter: OpenAI's moderation endpoint (no charge, no model tokens). People may write what they like about a
// book, spoilers included (the writer marks those). Only abuse waits for a person: harassment, hate, sexual content
// about minors, or clearly explicit sexual content. Violence and «illicit» are ignored, because plot talk trips them.
// If the check can't run (no key, timeout, error) the review is published: the report button and auto-hide still guard it.
const HOLD = ['harassment', 'harassment/threatening', 'hate', 'hate/threatening', 'sexual/minors'];
const SEXUAL_MAX = 0.8;
const NAME: Record<string, string> = { harassment: 'إساءة أو تهديد لشخص', hate: 'كراهية لفئة', sexual: 'محتوى جنسي' };
export type Screen = { hold: boolean; note: string | null };

export async function screen(texts: string[]): Promise<Screen[]> {
  const pass = texts.map(() => ({ hold: false, note: null }));
  const key = process.env.OPENAI_API_KEY;
  if (!key || !texts.length) return pass;
  try {
    const r = await fetch('https://api.openai.com/v1/moderations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'omni-moderation-latest', input: texts.map((t) => t.slice(0, 8000)) }),
      signal: AbortSignal.timeout(10_000), cache: 'no-store'
    });
    if (!r.ok) { console.error('review screen failed', r.status, (await r.text()).slice(0, 200)); return pass; }
    const j = await r.json();
    const res = Array.isArray(j?.results) ? j.results : [];
    return texts.map((_, i) => {
      const c = res[i]?.categories || {}, sc = res[i]?.category_scores || {};
      const hit = HOLD.filter((k) => c[k] === true);
      if (Number(sc.sexual) >= SEXUAL_MAX) hit.push('sexual');
      return hit.length ? { hold: true, note: 'فحص الإساءة: ' + [...new Set(hit.map((k) => NAME[k.split('/')[0]] || k))].join('، ') } : { hold: false, note: null };
    });
  } catch (e) {
    console.error('review screen failed', e);
    return pass;
  }
}

// review text as plain text: control and direction-override characters removed (line breaks kept), trimmed, capped
export const txt = (v: unknown, max: number) => (typeof v === 'string'
  ? v.replace(/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, '').replace(/\s+\n/g, '\n').trim().slice(0, max) : '');
