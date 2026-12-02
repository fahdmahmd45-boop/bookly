// Cover review: a vision model looks at every cover that hasn't been checked yet and sorts it.
//   ok        a flat, straight-on front cover of this book
//   mockup    a product photo: 3D render, angled box, several volumes, a book photographed on a table or in hands
//   wrong     clearly the cover of a different book (the title on it is another title)
//   bad       blank, placeholder, logo, or too poor to read
//   not_book  not a book at all (card, notebook, handwriting service, stationery, gift)
// mockup / wrong / bad covers are taken off the site (kept in cover_rejected) so the generated cover shows instead.
// not_book is only flagged, for a person to look at: a picture alone isn't enough to delete a book.
import { db, log, sleep, need } from './lib.mjs';
import { useOpenAI, openaiJSON } from './ai.mjs';

const MODEL = process.env.COVER_MODEL || 'claude-sonnet-5-5';
const VERDICTS = ['ok', 'mockup', 'wrong', 'bad', 'not_book'];

async function image(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (r.status === 404 || r.status === 410) return { gone: true };
    if (!r.ok) return null;
    let type = (r.headers.get('content-type') || '').split(';')[0].trim();
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 500) return null;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) type = buf[0] === 0x89 ? 'image/png' : buf.slice(8, 12).toString() === 'WEBP' ? 'image/webp' : 'image/jpeg';
    return { type, data: buf.toString('base64') };
  } catch { return null; }
}

const content0 = () => `You review book cover images for a book catalogue. For each numbered image decide one verdict:
- ok: a flat, straight-on front cover of the named book (small plain margins are fine).
- mockup: a product photo instead of a flat cover: 3D render, angled or perspective view, a box set or several volumes, a book photographed on a table, wood, fabric or in hands.
- wrong: the cover clearly shows a different title than the named book.
- bad: blank, placeholder, publisher logo only, or too low quality to read.
- not_book: the product is not a book (greeting card, notebook, handwritten note, stationery, gift).
Only say wrong when the title printed on the cover is readable and clearly different. Return every image through the save_verdicts tool, in one call.`;

async function ask(items) {
  if (useOpenAI()) {
    const parts = [{ text: content0(items) }];
    items.forEach((it, i) => { parts.push({ text: `Image ${i}: "${it.title}"` }); parts.push({ image: it.img }); });
    parts.push({ text: 'Return {"verdicts":[{"i":0,"v":"ok|mockup|wrong|bad|not_book","why":"short reason"}]} with one entry per image.' });
    const o = await openaiJSON(parts, { maxTokens: 2000, fn: 'covercheck' });
    return Array.isArray(o.verdicts) ? o.verdicts : [];
  }
  const key = need('ANTHROPIC_API_KEY', process.env.ANTHROPIC_API_KEY);
  const content = [{ type: 'text', text: content0(items) }];
  items.forEach((it, i) => { content.push({ type: 'text', text: `Image ${i}: "${it.title}"` }); content.push({ type: 'image', source: { type: 'base64', media_type: it.img.type, data: it.img.data } }); });
  const tool = { name: 'save_verdicts', description: 'Save one verdict per image.', input_schema: { type: 'object', properties: { verdicts: { type: 'array', items: { type: 'object', properties: { i: { type: 'integer' }, v: { type: 'string', enum: VERDICTS }, why: { type: 'string' } }, required: ['i', 'v'] } } }, required: ['verdicts'] } };
  for (let t = 0; t < 4; t++) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 2000, tools: [tool], tool_choice: { type: 'auto' }, messages: [{ role: 'user', content }] })
    });
    if (r.status === 429 || r.status >= 500) { await sleep(8000 * (t + 1)); continue; }
    if (!r.ok) throw new Error(`anthropic ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const j = await r.json();
    return j.content?.find((c) => c.type === 'tool_use')?.input?.verdicts || [];
  }
  throw new Error('anthropic busy');
}

export async function checkCovers({ limit = 3000 } = {}) {
  // covers are claimed 10 at a time (claim_covers marks them 'checking'), so two jobs never pay for the same cover
  const count = Object.fromEntries(VERDICTS.map((v) => [v, 0]));
  const patch = (id, body) => db(`editions?id=eq.${id}`, { method: 'PATCH', prefer: 'return=minimal', body });
  const release = (ids) => ids.length ? db(`editions?id=in.(${ids.join(',')})`, { method: 'PATCH', prefer: 'return=minimal', body: { cover_check: null } }) : null;
  let claimedTotal = 0, failsInRow = 0, gone = 0, later = 0;
  while (claimedTotal < limit) {
    const claimed = await db('rpc/claim_covers', { method: 'POST', body: { p_limit: 10 } });
    if (!claimed || !claimed.length) break;
    claimedTotal += claimed.length;
    const batch = [], retry = [];
    for (const e of claimed) {
      const thumb = e.thumb_url ? await image(e.thumb_url) : null;
      const main = thumb && thumb.data ? null : await image(e.cover_url);
      const got = thumb && thumb.data ? thumb : main;
      if (got && got.data) { batch.push({ ...e, img: got }); continue; }
      // only a cover that is really gone (404/410) is taken off; a busy server or a timeout is tried again later
      if (main && main.gone) { await patch(e.id, { cover_check: 'bad', cover_note: 'image is gone (404)', cover_rejected: e.cover_url, cover_url: null, thumb_url: null }); gone++; }
      else retry.push(e.id);
    }
    if (retry.length) { await release(retry); later += retry.length; }
    if (!batch.length) continue;
    let out;
    try { out = await ask(batch); failsInRow = 0; }
    catch (err) {
      log('cover batch failed', err.message);
      await release(batch.map((x) => x.id));
      if (++failsInRow >= 3) { log('covers: 3 failed batches in a row, stopping'); break; }
      continue;
    }
    const answered = new Set();
    for (const r of out) {
      const e = batch[r.i];
      if (!e || !VERDICTS.includes(r.v) || answered.has(e.id)) continue;
      answered.add(e.id);
      count[r.v]++;
      const note = r.why ? String(r.why).slice(0, 200) : null;
      const body = ['mockup', 'wrong', 'bad'].includes(r.v)
        ? { cover_check: r.v, cover_note: note, cover_rejected: e.cover_url, cover_url: null, thumb_url: null }
        : { cover_check: r.v, cover_note: note };
      await patch(e.id, body);
      if (r.v !== 'ok') log(`${r.v}: ${e.title} (${e.work_id}) ${note || ''}`);
    }
    await release(batch.filter((x) => !answered.has(x.id)).map((x) => x.id));
    log(`checked ${claimedTotal} covers`);
  }
  log('cover review:', JSON.stringify({ ...count, gone, tryAgainLater: later }));
}

if (import.meta.url === `file://${process.argv[1]}`) await checkCovers({ limit: +(process.argv[2] || 3000) });
