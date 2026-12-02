// Raff lists many books with no author anywhere (not in the name, the description or any field).
// This looks each one up on the web and only accepts an author that a real page names for that title,
// then sends the item back to the importer. Anything it can't confirm stays out of the catalogue.
import { db, log, sleep, need } from './lib.mjs';
import { useOpenAI, openaiJSON } from './ai.mjs';

const MODEL = process.env.AUTHOR_MODEL || 'claude-sonnet-5-5';

async function lookup(items) {
  const key = need('ANTHROPIC_API_KEY', process.env.ANTHROPIC_API_KEY);
  const list = items.map((it, i) => `${i}. «${it.title}»${it.raw?.ext_publisher ? ' — الناشر: ' + it.raw.ext_publisher : ''}`).join('\n');
  const prompt = `هذي كتب عربية من متجر كتب سعودي، بدون اسم المؤلف. لكل كتاب ابحث في الويب عن مؤلفه.
قواعد صارمة:
- اقبل المؤلف فقط إذا لقيت صفحة (متجر كتب، دار نشر، Goodreads، أبجد، جملون، نيل وفرات، مقال) تذكر هذا العنوان مع اسم المؤلف صراحة.
- إذا العنوان عام وله أكثر من كتاب بمؤلفين مختلفين، اختر اللي يطابق الناشر، وإذا ما تقدر تحسم اترك المؤلف فارغ.
- إذا المنتج مو كتاب (بطاقة، خط يد، دفتر، هدية) اكتب not_book: true.
- لا تخمّن من معرفتك أبدًا. بدون مصدر = فارغ.
${list}

بعد البحث سجّل النتيجة كلها في أداة save_authors مرة وحدة: عنصر لكل كتاب.`;
  if (useOpenAI()) {
    const o = await openaiJSON([{ text: prompt.replace('سجّل النتيجة كلها في أداة save_authors مرة وحدة', 'أرجع {"books":[{"i":0,"author_ar":"","author_en":"","source_url":"","not_book":false}]}') }], { web: true, maxTokens: 3000, fn: 'authors' });
    return Array.isArray(o.books) ? o.books : [];
  }
  const tools = [
    { type: 'web_search_20250305', name: 'web_search', max_uses: items.length * 2 },
    { name: 'save_authors', description: 'Save the author found for every book in the list.', input_schema: { type: 'object', properties: { books: { type: 'array', items: { type: 'object', properties: {
      i: { type: 'integer' }, author_ar: { type: 'string' }, author_en: { type: 'string' }, source_url: { type: 'string' }, not_book: { type: 'boolean' } }, required: ['i'] } } }, required: ['books'] } }
  ];
  let messages = [{ role: 'user', content: prompt }];
  for (let turn = 0, t = 0; turn < 4 && t < 6;) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 4000, tools, messages })
    });
    if (r.status === 429 || r.status >= 500) { t++; await sleep(10000 * t); continue; }
    if (!r.ok) throw new Error(`anthropic ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const j = await r.json();
    const save = j.content?.find((c) => c.type === 'tool_use' && c.name === 'save_authors');
    if (save) return save.input?.books || [];
    if (j.stop_reason === 'pause_turn') { messages = [...messages, { role: 'assistant', content: j.content }]; turn++; continue; }
    messages = [...messages, { role: 'assistant', content: j.content }, { role: 'user', content: 'سجّل النتيجة الحين في أداة save_authors.' }]; turn++;
  }
  return [];
}

export async function findAuthors({ limit = 600 } = {}) {
  // items are claimed 5 at a time (claim_for_authors), so two jobs never pay to look up the same book
  const release = (ids) => ids.length ? db(`import_items?id=in.(${ids.join(',')})`, { method: 'PATCH', prefer: 'return=minimal', body: { note: 'no author', updated_at: new Date().toISOString() } }) : null;
  let found = 0, none = 0, notBook = 0, claimedTotal = 0, failsInRow = 0;
  while (claimedTotal < limit) {
    const batch = await db('rpc/claim_for_authors', { method: 'POST', body: { p_limit: 5 } });
    if (!batch || !batch.length) break;
    claimedTotal += batch.length;
    let out = [];
    try { out = await lookup(batch); failsInRow = 0; }
    catch (e) {
      log('author batch failed', e.message);
      await release(batch.map((x) => x.id));
      if (++failsInRow >= 3) { log('authors: 3 failed batches in a row, stopping'); break; }
      continue;
    }
    const answered = new Set();
    for (const r of out) {
      const it = batch[r.i];
      if (!it || answered.has(it.id)) continue;
      answered.add(it.id);
      if (r.not_book) { notBook++; await db(`import_items?id=eq.${it.id}`, { method: 'PATCH', prefer: 'return=minimal', body: { status: 'skipped', note: 'not a book (web check)' } }); continue; }
      let name = String(r.author_ar || r.author_en || '').replace(/\s*[(\[].*?[)\]]\s*/g, ' ').replace(/\s*(ترجمة|تحقيق|تقديم)[:\s].*$/, '').trim();
      name = name.split(/[،,]| و(?=\S)/)[0].trim();   // several authors: keep the first
      if (/(مجموعة|مؤلفين|متعدد|غير معروف|مجهول)/.test(name)) name = '';
      if (!name || !/^https?:\/\//.test(r.source_url || '')) { none++; await db(`import_items?id=eq.${it.id}`, { method: 'PATCH', prefer: 'return=minimal', body: { note: 'no author (not found on the web)' } }); continue; }
      found++;
      await db(`import_items?id=eq.${it.id}`, { method: 'PATCH', prefer: 'return=minimal', body: { author: name, status: 'enriched', note: null, raw: { ...(it.raw || {}), author_source: r.source_url, author_en: r.author_en || null } } });
      log(`${it.title} → ${name}  (${r.source_url})`);
    }
    await release(batch.filter((x) => !answered.has(x.id)).map((x) => x.id));
    log(`looked up ${claimedTotal}: found ${found}, not found ${none}, not books ${notBook}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await findAuthors({ limit: +(process.argv[2] || 600) });
