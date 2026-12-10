// The reading partner's prompt, built in one place so the route and the offline evaluation
// (scripts/qa/advisor-eval.ts) send exactly the same thing.
import { catalogLines, type Catalog } from './catalog';
import { selectCandidates, normAr } from './candidates';

export const RULES = `أنت «شريك القراءة» في Booksle، مستشار كتب ذكي للقرّاء العرب. افهم بالضبط وش يبي القارئ عن طريق أسئلة متابعة ذكية، ثم رشّح كتبًا حقيقية من فهرس Booksle فقط.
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
{"say":"ردك","options":["..."],"recs":[{"id":"...","why":"...","hint":"..."}],"summary":"..."}
إذا سألك القارئ عن اسم الموقع أو معناه: Booksle من Books (كتب) و le تُنطق «لي»، يعني «كتب لي»: مجموعة كتب القارئ نفسه، مكتبته. والموقع لاكتشاف الكتب، وتقييم اللي قراها القارئ ومشاركة تقييمه، وترتيب مكتبته، وما يبيع كتب.`;

const strs = (a: unknown, max = 200, len = 80) =>
  Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(0, max).map((x: string) => x.slice(0, len)) : [];

// full = true sends the whole catalogue (the old behaviour), kept for side-by-side evaluation only.
// lite (the cheaper partner): fewer, shorter catalogue lines, and no catalogue at all while the reader hasn't said
// what they want yet ("هلا", "أبي كتاب") — those turns only ask a question, so the books would be paid for and unused.
export type Lite = { limit: number; descLen: number; gate: boolean };
export const LITE: Lite = { limit: 60, descLen: 70, gate: true };
const ASK_NOW = /رشح|اقترح|فاجئ|اي شي|أي شي|اختار لي|اختر لي|عطني|اعطني|ابي كتاب الحين|بسرعة/;
export function buildAdvisorPrompt(cat: Catalog, b: any, { full = false, lite = null }: { full?: boolean; lite?: Lite | null } = {}) {
  const transcript = typeof b.transcript === 'string' ? b.transcript.slice(-6000) : '';
  if (!transcript) return null;
  const read = strs(b.read), want = strs(b.want), nope = strs(b.nope), likes = strs(b.likes, 40), shown = strs(b.shown, 60);
  const lang = b.lang === 'ar' ? 'العربية فقط' : b.lang === 'en' ? 'الإنجليزية فقط' : 'العربية والإنجليزية';

  const byId = new Map(cat.W.map((w) => [w.id, w]));
  const shelf = (Array.isArray(b.shelf) ? b.shelf : []).slice(0, 3)
    .filter((x: any) => x && typeof x.id === 'string' && byId.has(x.id))
    .map((x: any, i: number) => {
      const w: any = byId.get(x.id), a = cat.AU[w.ak];
      const t = (w.ar ? w.ar.t : '') + (w.en ? ' / ' + w.en.t : '');
      return `الكتاب رقم ${i + 1}: ${w.id} | ${t} | ${a ? a[0] || a[1] : ''} | ${x.open ? 'مكشوف' : 'ملفوف (لا تذكر اسمه ولا كاتبه)'}`;
    });
  const focus = typeof b.focus === 'string' && byId.has(b.focus) ? b.focus : '';
  // the books this reader and conversation can use, not the whole catalogue (see lib/candidates.ts)
  const pick = full ? null : selectCandidates(cat, { transcript, read, want, nope, likes, shown, shelf: (Array.isArray(b.shelf) ? b.shelf : []).slice(0, 3).map((x: any) => x && x.id).filter(Boolean), focus, lang: b.lang }, lite ? lite.limit : undefined);
  const lines = pick ? catalogLines({ ...cat, W: pick.works }, lite ? lite.descLen : 150) : catalogLines(cat);
  const readerLines = transcript.split('\n').filter((l) => l.startsWith('القارئ:'));
  const sinceRecs0 = transcript.split('\n').reduce((n, l) => (l.includes('[رشّحت') ? 0 : l.startsWith('القارئ:') ? n + 1 : n), 0);
  const noCat = !!(lite && lite.gate && pick && !pick.signal && !shelf.length && !focus && sinceRecs0 < 2
    && !ASK_NOW.test(normAr(readerLines.slice(-1)[0] || '')));
  const head = pick
    ? `مقتطف من فهرس Booksle: أنسب ${pick.works.length} كتاب لهذا القارئ وهذي المحادثة، من أصل ${cat.W.length} كتاب. رشّح منها فقط. أي كتاب سمّاه القارئ، وكتب أي كاتب سمّاه، داخلة فيها إذا كانت موجودة في Booksle.\n(id | العنوان | الكاتب | التصنيفات | المواضيع | السنة | الصعوبة | الطول | اللغات | نبذة):`
    : 'الفهرس (id | العنوان | الكاتب | التصنيفات | المواضيع | السنة | الصعوبة | الطول | اللغات | نبذة):';
  const system = noCat
    ? [RULES, 'ما معك فهرس في هالرسالة لأن القارئ ما وضّح وش يبي للحين: لا ترشّح أي كتاب (recs فاضية [])، واسأل سؤال واحد قصير يوضّح طلبه، مع options مناسبة.']
    : [RULES, `${head}\n${lines}`];
  const sinceRecs = transcript.split('\n').reduce((n, l) => (l.includes('[رشّحت') ? 0 : l.startsWith('القارئ:') ? n + 1 : n), 0);
  const clearNote = lite && pick && pick.clear && !shelf.length && !focus ? 'طلب القارئ واضح بما يكفي: رشّح الحين ٣ كتب، لا تسأل.\n' : '';
  // The English page: everything the reader sees (say, options, why, hint, summary) comes back in plain English.
  const en = b.ui === 'en';
  const styleNote = en
    ? 'الأسلوب: القارئ يستخدم Booksle بالإنجليزي، فاكتب say وكل options وwhy وhint وsummary بالإنجليزي البسيط الودود، حتى لو العناوين في الفهرس عربية، بدون رموز تنسيق، وكل خيار في options من كلمتين إلى أربع كلمات.\n'
    : lite ? 'الأسلوب: لهجة خليجية سعودية (تبي، ودك، وش)، بدون أي رموز تنسيق مثل ** أو #، وكل خيار في options من كلمتين إلى أربع كلمات بس.\n' : '';
  const turnNote = sinceRecs >= 3 ? 'هذي رسالة القارئ رقم ' + sinceRecs + ' بدون ترشيح: لازم ترشّح الحين، ممنوع تسأل.' : 'رسائل القارئ بعد آخر ترشيح: ' + sinceRecs + '.';
  const user = `${clearNote}${styleNote}${turnNote}
لغة القراءة المفضلة: ${lang} (آخر عمود في الفهرس يوضح اللغات المتاحة).
${shelf.length ? 'رف القارئ الحين (آخر ترشيح، وهي المقصودة بـ«الثلاثة» أو «عنهم» أو «رقم كذا»):\n' + shelf.join('\n') + '\n' : ''}${focus ? 'رسالة القارئ الأخيرة عن هذا الكتاب بالذات: ' + focus + (b.wrapped ? ' (ملفوف: لا تذكر اسمه ولا كاتبه)' : '') + '\n' : ''}ملف القارئ: قرأ: ${read.join(', ') || 'لا شيء'} | يبي يقرأ أو يقرأ الحين: ${want.join(', ') || 'لا شيء'} | رفض: ${nope.join(', ') || 'لا شيء'} | اهتمامات: ${likes.join(', ') || 'غير محددة'} | رُشّح له في هذه المحادثة: ${shown.join(', ') || 'لا شيء'}

المحادثة:
${transcript}

رد المستشار (JSON):`;
  return { system, user, candidates: noCat ? 0 : pick ? pick.works.length : cat.W.length, must: pick ? pick.must : 0, noCat };
}
