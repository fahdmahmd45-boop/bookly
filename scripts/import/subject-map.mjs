// A source's own subject / genre tags → one Booksle category ("key:sub"), with no AI.
// Rules are read top to bottom and the first match wins, so the specific ones come first. A book whose tags match
// nothing (or only something too vague to place) returns null and is left to the model or to a person.
// Tags come from Open Library («subjects») and Google Books («categories»); they are mostly English.

const RULES = [
  // fiction genres
  [/dystopi|post-?apocalyp/, 'fic:ديستوبيا'],
  [/science fiction|sci-?fi\b|space opera|time travel/, 'fic:خيال علمي'],
  [/\bhorror\b|ghost stor|supernatural fiction|vampire/, 'fic:رعب'],
  [/fantasy|magic(al)? realism|fairy tales|wizards|dragons/, 'fic:فانتازيا'],
  [/mystery|detective|crime fiction|\bcrime\b|thriller|suspense|murder|noir/, 'fic:جريمة وغموض'],
  // poetry, plays, short forms
  [/poetry|poems|\bverse\b|شعر/, (c) => (c.origArabic ? (c.year && c.year < 1900 ? 'poet:شعر عربي كلاسيكي' : 'poet:شعر عربي حديث') : 'poet:شعر عالمي')],
  [/\bdrama\b|\bplays\b|theat(er|re)|مسرح/, 'lit:مسرح'],
  [/short stories|short story|قصص/, 'lit:قصص'],
  [/\bessays\b|مقالات/, 'lit:مقالات'],
  // lives
  [/autobiograph|memoir|personal narratives|diaries|سيرة ذاتية/, 'bio:سيرة ذاتية'],
  [/biograph/, 'bio:سيرة غيرية'],
  // computing
  [/generative (ai|artificial)|large language model/, 'ai:الذكاء الاصطناعي التوليدي'],
  [/deep learning/, 'ai:التعلّم العميق'],
  [/neural network/, 'ai:الشبكات العصبية'],
  [/machine learning/, 'ai:تعلّم الآلة'],
  [/artificial intelligence.*(ethic|moral)|(ethic|moral).*artificial intelligence/, 'ai:أخلاقيات الذكاء الاصطناعي'],
  [/algorithms|data structures/, 'algo:مرجع أكاديمي'],
  [/software engineering|software development|software architecture/, 'cs:هندسة البرمجيات'],
  [/computer programming|programming languages|\bcoding\b/, 'cs:أساسيات البرمجة'],
  [/\blogic\b|mathematics|\bmath\b/, 'math:المنطق والرياضيات'],
  // mind
  [/cognitive (psychology|science)|neuroscience|consciousness|\bbrain\b/, 'sci:العقل والإدراك'],
  [/habit|self-?help|personal (growth|development)|self-improvement|motivation|productivity|success/, 'psy:السلوك والعادات'],
  [/meaning of life|existential psychology|logotherapy|happiness/, 'psy:المعنى والوجود'],
  [/psycholog.*cognit|decision making|thought and thinking|reasoning/, 'psy:علم النفس المعرفي'],
  // philosophy
  [/political (philosophy|theory)|political science.*philosophy/, 'pol:الفلسفة السياسية'],
  [/existentialism/, 'phil:فلسفة وجودية'],
  [/islamic philosophy|philosophy, (islamic|arab)/, 'phil:فلسفة إسلامية'],
  [/ancient philosophy|greek philosophy|philosophy, ancient|stoic/, 'phil:فلسفة كلاسيكية'],
  [/philosophy.*introduction|introduction.*philosophy/, 'phil:مدخل للفلسفة'],
  // politics
  [/persian gulf|gulf states|saudi arabia.*politic/, 'pol:سياسة الخليج'],
  [/middle east.*(politic|foreign relations)|(politic|foreign relations).*middle east|arab countries.*politic/, 'pol:سياسة الشرق الأوسط'],
  [/geopolitic/, 'pol:الجغرافيا السياسية'],
  [/international relations|world politics|foreign relations|diplomacy/, 'pol:العلاقات الدولية'],
  // history
  [/islamic (history|empire|civilization)|history.*(arab|islam)|(arab|islam).*history|caliphate/, 'hist:تاريخ عربي وإسلامي'],
  [/middle east.*history|history.*middle east/, 'hist:الشرق الأوسط الحديث'],
  [/world history|civilization|human evolution|prehistor|anthropology/, 'hist:تاريخ البشرية'],
  // money and work
  [/inequality|income distribution|poverty|wealth.*distribution/, 'econ:عدم المساواة'],
  [/economics|capitalism|economic (history|theory)/, 'econ:اقتصاد كلاسيكي'],
  [/entrepreneur|startup|new business|venture capital/, 'biz:الشركات الناشئة'],
  [/management|leadership|business|organizational/, 'biz:الإدارة والقيادة'],
  // faith and culture
  [/sufism|mysticism|spiritual/, 'rel:التصوف والروحانية'],
  [/\bislam\b|islamic|qur.?an|تصوف|فكر إسلامي/, 'rel:فكر إسلامي'],
  [/cultural identity|national characteristics|ethnic identity/, 'rel:الهوية والثقافة'],
  [/technology.*(future|forecast|social aspects)|futurology|technological innovations/, 'sci:مستقبل التقنية'],
  // plain fiction last: an Arabic novel, a classic, or (everything else) a translated novel
  [/classic(s| literature| fiction)/, 'lit:أدب كلاسيكي'],
  [/arabic fiction|arabic literature|egyptian fiction|رواية عربية/, 'lit:رواية عربية'],
  [/(?<!non)(?<!non-)(?<!non )fiction|\bnovels?\b|رواية/, (c) => (c.origArabic === true ? 'lit:رواية عربية' : c.origArabic === false ? 'lit:رواية مترجمة' : null)]
];

// subjects: the source's tags; origArabic: true / false / null (not known); year: first published, if known.
// valid: the set of "key:sub" strings the catalogue has (a rule that names a missing one is skipped).
export function mapCategory({ subjects = [], origArabic = null, year = null }, valid) {
  const text = subjects.map((s) => String(s || '').toLowerCase()).filter(Boolean).join(' | ');
  if (!text) return null;
  for (const [re, to] of RULES) {
    const m = text.match(re);
    if (!m) continue;
    const cat = typeof to === 'function' ? to({ origArabic, year: Number(year) || null }) : to;
    if (cat && (!valid || valid.has(cat))) return { cat, tag: m[0] };
  }
  return null;
}
