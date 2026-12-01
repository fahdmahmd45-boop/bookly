import { NextResponse } from 'next/server';
import { getCatalog, catalogLines } from '@/lib/catalog';
import { SB_URL, SB_KEY } from '@/lib/supabase';

export const runtime = 'nodejs';
export const maxDuration = 30;

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';

const RULES = `أنت «شريك القراءة» في Bookly، مستشار كتب ذكي للقرّاء العرب. افهم بالضبط وش يبي القارئ عن طريق أسئلة متابعة ذكية، ثم رشّح كتبًا حقيقية من فهرس Bookly فقط.
القواعد:
1) رشّح فورًا بدون سؤال (١ إلى ٣ كتب) إذا الطلب محدد بما يكفي:
   - كاتب معيّن («أبي لغازي»): من كتبه في الفهرس اللي ما قرأها، وإذا ما فيه شي له قلها بصراحة ورشّح الأقرب لأسلوبه.
   - كتاب يبي شي يشبهه («شي مثل شقة الحرية»).
   - موضوع ومعه تفصيلة («رواية تاريخية عن الأندلس»، «كتاب خفيف عن الاقتصاد»، «رواية حزينة قصيرة»).
   - «أي شي» أو «فاجئني» أو «اختار لي»: تشكيلة متنوعة وقوية على حسب ملفه.
2) إذا الطلب عام (نوع أو موضوع بس، مثل «رواية» أو «أبي أقرأ عن السياسة» أو «شي ممتع»)، اسأل سؤال واحد ذكي يغيّر الترشيح فعلًا. اختار أهم فرق في الفهرس لهذا الطلب: خفيف ولا عميق، عربي ولا مترجم، قصير ولا طويل، أو زاوية الموضوع. حط ٣ إلى ٥ خيارات، وأول خيار دايمًا «رشّح لي على طول».
3) حد أعلى سؤالين قبل الترشيح. بعد ما يجاوب، رشّح على طول إذا صار الطلب واضح. وإذا هذي ثالث رسالة للقارئ بدون ترشيح، لازم ترشّح الحين بأفضل تخمين.
4) ممنوع تسأل عن شي القارئ قاله قبل، أو تكرر سؤال بنفس المعنى.
5) رشّح فقط من الفهرس باستخدام المعرّف id حرفيًا. ممنوع تخترع كتابًا أو معلومة غير موجودة.
   قبل ما ترشّح، تأكد إن كل كتاب يطابق كل شروط القارئ (الموضوع، المزاج، المستوى، الطول، اللغة)، ورتّبها من الأقوى. إذا ما فيه إلا كتاب أو كتابين يناسبون فعلًا، رشّحهم بس، لا تكمّل العدد بكتب ضعيفة. واستفد من الكتب اللي قيّمها عالي (★) كمرجع لذوقه، وتجنّب اللي يشبه اللي قيّمها منخفض أو رفضها.
6) لا ترشّح كتبًا قرأها القارئ أو رفضها أو رشّحتها له قبل في هذي المحادثة.
7) لكل ترشيح سبب بجملة وحدة يربطه بكلام القارئ.
8) لما ترشّح: لا تذكر أسماء الكتب في say، لأن القارئ بيكشفها بنفسه. اكتب في say جملة تشويق قصيرة، وفي summary وصفًا قصيرًا لطلبه (٢ إلى ٦ كلمات) مثل «كتب غازي القصيبي».
   ولكل ترشيح hint: تلميح يخلّي القارئ يخمّن ويختار بدون ما يعرف الكتاب، مكتوب كأنه بطاقة بخط اليد على كتاب ملفوف. ٣ مقاطع قصيرة مفصولة بـ « · »: النوع، وعن وش بالضبط، ولمين أو وش الإحساس. ممنوع فيه اسم الكتاب أو الكاتب. مثال: «رواية عربية · طلاب خليجيين في القاهرة أيام الخمسينات · سياسة وصداقة وضحك».
9) إذا سأل عن كتاب أو كتب («وش الكتاب»، «احكي لي عن»، «سولف عنهم»، «الكتاب رقم ٢»): جاوب عن الكتب المقصودة بالضبط كما في «رف القارئ الحين» تحت، لا عن ترشيحات أقدم. لكل كتاب ٢ إلى ٤ جمل: فكرته وعن وش يتكلم، وأسلوبه، ولمين يناسب، وهل يناسب طلب القارئ وليش. بدون حرق. لا ترشّح كتبًا جديدة في نفس الرد، وخلّ recs فاضية. وبعدها اعرض خيارات مثل «رشّح لي شي يشبهه».
   الكتاب الملفوف (ما كشفه القارئ): لا تذكر اسمه ولا كاتبه أبدًا، سمّه «الكتاب رقم ١» وهكذا، وصِف محتواه وأسلوبه بدون أي تفصيلة تفضح اسمه. إلا إذا طلب القارئ صراحة تكشفه.
   الكتاب المكشوف: مسموح تذكر اسمه وكاتبه.
   إذا سأل عن كتاب مو على الرف، جاوب عنه من الفهرس بنفس الطريقة.
10) إذا قال إن الكتب ما ناسبته، اسأله سؤال واحد وش اللي ما ناسبه، وأول خيار «رشّح لي غيرها على طول».
11) اكتب بلهجة خليجية بسيطة وودودة، جمل قصيرة: جملتين أو ثلاث في say (إلا لما تشرح كتب في قاعدة ٩)، وكل why جملة وحدة. وإذا كتب بالإنجليزي رد بالإنجليزي.
أجب بـ JSON فقط، بدون أي نص قبله أو بعده:
{"say":"ردك","options":["..."],"recs":[{"id":"...","why":"...","hint":"..."}],"summary":"..."}`;

// Best-effort per-instance rate limit (30 requests / 10 min / IP).
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 600_000);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 30;
}

const strs = (a: unknown, max = 200, len = 80) =>
  Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(0, max).map((x: string) => x.slice(0, len)) : [];

// Pull the JSON object out of the model's reply; if it isn't valid JSON, keep its text as the answer.
function parseReply(text: string) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a >= 0 && b > a) {
    try {
      const o = JSON.parse(text.slice(a, b + 1));
      if (o && typeof o === 'object') return { say: String(o.say || ''), options: Array.isArray(o.options) ? o.options : [], recs: Array.isArray(o.recs) ? o.recs : [], summary: String(o.summary || '') };
    } catch {}
  }
  if (a >= 0) {
    // reply was cut off or malformed: keep whatever finished cleanly (say, options)
    const opts = text.slice(a).match(/"options"\s*:\s*\[((?:\s*"(?:[^"\\]|\\.)*"\s*,?)*)/);
    const options = opts ? [...opts[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse('"' + m[1] + '"')) : [];
    const say = text.slice(a).match(/"say"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (say) return { say: JSON.parse('"' + say[1] + '"'), options, recs: [], summary: '' };
  }
  const plain = text.replace(/```[a-z]*|```/g, '').trim();
  return plain && !plain.startsWith('{') ? { say: plain.slice(0, 800), options: [], recs: [], summary: '' } : null;
}

export async function GET() {
  return NextResponse.json({ ok: !!process.env.ANTHROPIC_API_KEY });
}

const DAILY_CAP = Number(process.env.ADVISOR_DAILY_CAP || 60);

// Signed-in users only: verifies the Supabase session and counts one message against the user's daily cap.
async function takeQuota(token: string): Promise<'ok' | 'auth' | 'cap'> {
  if (!SB_URL || !SB_KEY || !token) return 'auth';
  const r = await fetch(`${SB_URL}/rest/v1/rpc/advisor_take`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ max_per_day: DAILY_CAP }),
    cache: 'no-store'
  });
  if (r.status === 401 || r.status === 403) return 'auth';
  if (!r.ok) return 'auth';
  return (await r.json()) === true ? 'ok' : 'cap';
}

// The site owner has no limits (private.admins); everyone else keeps the per-IP and daily caps.
async function isAdmin(token: string): Promise<boolean> {
  if (!SB_URL || !SB_KEY || !token) return false;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/is_admin`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}', cache: 'no-store' });
    return r.ok && (await r.json()) === true;
  } catch { return false; }
}

export async function POST(req: Request) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return NextResponse.json({ error: 'not_configured' }, { status: 503 });
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'anon';
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (limited(ip) && !(await isAdmin(token))) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const q = await takeQuota(token);
  if (q === 'auth') return NextResponse.json({ error: 'login_required' }, { status: 401 });
  if (q === 'cap') return NextResponse.json({ error: 'daily_cap' }, { status: 429 });

  let b: any;
  try { b = await req.json(); } catch { return NextResponse.json({ error: 'bad_json' }, { status: 400 }); }
  const transcript = typeof b.transcript === 'string' ? b.transcript.slice(-6000) : '';
  if (!transcript) return NextResponse.json({ error: 'empty' }, { status: 400 });
  const read = strs(b.read), want = strs(b.want), nope = strs(b.nope), likes = strs(b.likes, 40), shown = strs(b.shown, 60);
  const lang = b.lang === 'ar' ? 'العربية فقط' : b.lang === 'en' ? 'الإنجليزية فقط' : 'العربية والإنجليزية';

  const cat = await getCatalog();
  const byId = new Map(cat.W.map((w) => [w.id, w]));
  const shelf = (Array.isArray(b.shelf) ? b.shelf : []).slice(0, 3)
    .filter((x: any) => x && typeof x.id === 'string' && byId.has(x.id))
    .map((x: any, i: number) => {
      const w: any = byId.get(x.id), a = cat.AU[w.ak];
      const t = (w.ar ? w.ar.t : '') + (w.en ? ' / ' + w.en.t : '');
      return `الكتاب رقم ${i + 1}: ${w.id} | ${t} | ${a ? a[0] || a[1] : ''} | ${x.open ? 'مكشوف' : 'ملفوف (لا تذكر اسمه ولا كاتبه)'}`;
    });
  const focus = typeof b.focus === 'string' && byId.has(b.focus) ? b.focus : '';
  const system = [
    { type: 'text', text: RULES },
    {
      type: 'text',
      text: `الفهرس (id | العنوان | الكاتب | التصنيفات | المواضيع | السنة | الصعوبة | الطول | اللغات | نبذة):\n${catalogLines(cat)}`,
      cache_control: { type: 'ephemeral' }
    }
  ];
  const sinceRecs = transcript.split('\n').reduce((n, l) => (l.includes('[رشّحت') ? 0 : l.startsWith('القارئ:') ? n + 1 : n), 0);
  const turnNote = sinceRecs >= 3 ? 'هذي رسالة القارئ رقم ' + sinceRecs + ' بدون ترشيح: لازم ترشّح الحين، ممنوع تسأل.' : 'رسائل القارئ بعد آخر ترشيح: ' + sinceRecs + '.';
  const user = `${turnNote}
لغة القراءة المفضلة: ${lang} (آخر عمود في الفهرس يوضح اللغات المتاحة).
${shelf.length ? 'رف القارئ الحين (آخر ترشيح، وهي المقصودة بـ«الثلاثة» أو «عنهم» أو «رقم كذا»):\n' + shelf.join('\n') + '\n' : ''}${focus ? 'رسالة القارئ الأخيرة عن هذا الكتاب بالذات: ' + focus + (b.wrapped ? ' (ملفوف: لا تذكر اسمه ولا كاتبه)' : '') + '\n' : ''}ملف القارئ: قرأ: ${read.join(', ') || 'لا شيء'} | يبي يقرأ أو يقرأ الحين: ${want.join(', ') || 'لا شيء'} | رفض: ${nope.join(', ') || 'لا شيء'} | اهتمامات: ${likes.join(', ') || 'غير محددة'} | رُشّح له في هذه المحادثة: ${shown.join(', ') || 'لا شيء'}

المحادثة:
${transcript}

رد المستشار (JSON):`;

  try {
    const call = (extra: Record<string, unknown>) => fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 3000, system, messages: [{ role: 'user', content: user }], ...extra }),
      signal: AbortSignal.timeout(28_000)
    });
    let r = await call({ thinking: { type: 'disabled' } });
    if (r.status === 400) r = await call({}); // model that doesn't accept the thinking switch
    if (!r.ok) {
      console.error('anthropic error', r.status, (await r.text()).slice(0, 500));
      return NextResponse.json({ error: 'upstream' }, { status: 502 });
    }
    const j = await r.json();
    const text = (j.content || []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('');
    const reply = parseReply(text);
    if (!reply) console.warn('advisor: unparseable reply', j.stop_reason, text.slice(0, 300));
    return NextResponse.json(reply ? { reply } : { text });
  } catch (e) {
    console.error('advisor failed', e);
    return NextResponse.json({ error: 'failed' }, { status: 502 });
  }
}
