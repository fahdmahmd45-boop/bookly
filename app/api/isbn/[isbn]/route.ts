import { NextResponse } from 'next/server';
import { isbn13 } from '@/lib/catalog';
import { vetCover } from '@/lib/cover-vet';

export const runtime = 'nodejs';
export const maxDuration = 20;

import { SB_URL, SB_KEY, sbHeaders } from '@/lib/supabase';

async function fromDb(is: string) {
  if (!SB_URL || !SB_KEY) return null;
  const r = await fetch(`${SB_URL}/rest/v1/editions?select=work_id,lang&isbn13=eq.${is}&limit=1`, {
    headers: sbHeaders(),
    cache: 'no-store'
  });
  if (!r.ok) return null;
  const rows = await r.json();
  return rows[0] || null;
}

async function fromGoogle(is: string) {
  const k = process.env.GOOGLE_BOOKS_API_KEY;
  const r = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${is}${k ? `&key=${k}` : ''}`, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) return null;
  const v = (await r.json()).items?.[0]?.volumeInfo;
  if (!v) return null;
  const img = v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail;
  return { title: v.title + (v.subtitle ? ': ' + v.subtitle : ''), author: (v.authors || []).join('، '), lang: v.language === 'ar' ? 'ar' : 'en', publisher: v.publisher, pages: v.pageCount, cover: img ? img.replace(/^http:/, 'https:').replace('&edge=curl', '').replace('zoom=1', 'zoom=2') : null, source: 'google' };
}

async function fromOpenLibrary(is: string) {
  const r = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${is}&format=json&jscmd=data`, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Bookly (book discovery)' } });
  if (!r.ok) return null;
  const v = (await r.json())[`ISBN:${is}`];
  if (!v) return null;
  return { title: v.title + (v.subtitle ? ': ' + v.subtitle : ''), author: (v.authors || []).map((a: any) => a.name).join('، '), lang: /[؀-ۿ]/.test(v.title) ? 'ar' : 'en', publisher: v.publishers?.[0]?.name, pages: v.number_of_pages, cover: v.cover?.large || v.cover?.medium || null, source: 'openlibrary' };
}

export async function GET(_req: Request, ctx: { params: Promise<{ isbn: string }> }) {
  const { isbn } = await ctx.params;
  const is = isbn13(isbn);
  if (!is || !/^97[89]\d{10}$/.test(is)) return NextResponse.json({ error: 'not_isbn' }, { status: 400 });
  const hit = await fromDb(is).catch(() => null);
  if (hit) return NextResponse.json({ isbn: is, work: hit.work_id, lang: hit.lang });
  const ext = (await fromGoogle(is).catch(() => null)) || (await fromOpenLibrary(is).catch(() => null));
  // the store's picture is shown only if it looks like a book front (not a publisher's logo or an «image not available»);
  // if it doesn't, Open Library's cover for the same ISBN gets the same check, and failing that the book has no cover yet
  if (ext) ext.cover = (await vetCover(ext.cover)) || (await vetCover(`https://covers.openlibrary.org/b/isbn/${is}-L.jpg?default=false`));
  return NextResponse.json({ isbn: is, work: null, guess: ext }, { headers: { 'Cache-Control': 's-maxage=86400' } });
}
