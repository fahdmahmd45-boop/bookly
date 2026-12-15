// App shell markup (ported from the prototype). app.js renders into #view.
export const shell = "<div class=\"app\">\n  <nav class=\"tabbar\" aria-label=\"التنقل\">\n    <div class=\"sd-top\"><a class=\"brand\" href=\"#home\" aria-label=\"Booksle\"><i></i>Booksle</a></div>\n    <a href=\"#home\" data-v=\"home\"><svg viewBox=\"0 0 24 24\"><path d=\"M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z\"/></svg>الرئيسية</a>\n    <a href=\"#advisor\" data-v=\"advisor\"><svg viewBox=\"0 0 24 24\"><path d=\"M7.3 3h9.4a2.3 2.3 0 0 1 2.3 2.3v10.9a2.3 2.3 0 0 1-2.3 2.3H7.3A2.3 2.3 0 0 1 5 16.2V5.3A2.3 2.3 0 0 1 7.3 3z\"/><path d=\"M15.8 3v15.5\"/><path d=\"M11.6 18.5v2.6l-1.2-.9-1.2.9v-2.6\"/><circle cx=\"8.5\" cy=\"9.8\" r=\"1.1\" style=\"fill:currentColor;stroke:none\"/><circle cx=\"12.3\" cy=\"9.8\" r=\"1.1\" style=\"fill:currentColor;stroke:none\"/><path d=\"M8.5 13c1.1 1.3 2.7 1.3 3.8 0\"/></svg>شريك القراءة</a>\n    <a href=\"#browse\" data-v=\"browse\"><svg viewBox=\"0 0 24 24\"><circle cx=\"11\" cy=\"11\" r=\"7\"/><path d=\"m20 20-3.5-3.5\"/></svg>تصفّح</a>\n    <a href=\"#library\" data-v=\"library\" id=\"libTab\"><svg viewBox=\"0 0 24 24\"><path d=\"M5 4h4v16H5zM10 4h4v16h-4z\"/><path d=\"m15 5 3.6-.9 3 15.5-3.7.9z\"/></svg>مكتبتي</a>\n    <a href=\"#me\" data-v=\"me\"><svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21a8 8 0 0 1 16 0\"/></svg>حسابي</a>\n  </nav>\n  <main id=\"view\"></main>\n</div>\n<div class=\"scrim\" id=\"scrim\"></div>\n<div class=\"sheet\" id=\"sheet\" role=\"dialog\" aria-modal=\"true\"><div class=\"grab\"></div><div id=\"sheetIn\"></div></div>\n<div class=\"toast\" id=\"toast\" role=\"status\" aria-live=\"polite\"></div>\n<input type=\"file\" id=\"camIn\" accept=\"image/*\" capture=\"environment\" class=\"sr\" tabindex=\"-1\" aria-hidden=\"true\">\n<input type=\"file\" id=\"picIn\" accept=\"image/*\" class=\"sr\" tabindex=\"-1\" aria-hidden=\"true\">\n";

// The top of the home page, drawn by the page itself before the catalogue and app.js arrive, so a phone shows real
// content at once instead of a blank screen. It must stay identical to the start of home() in client/app.js (same
// classes, same text): app.js then redraws it in place and nothing moves. The top-bar buttons are empty placeholders
// of the same size until app.js fills them (they depend on sign-in).
import en from '@/i18n/en.json';

// The same pieces in English come from the dictionary the English bundle is built from, so both stay in step.
const segs = en.segments as Record<string, string>;
const E = (ar: string) => segs[ar] ?? ar;
const chips = ['وش فكرة Booksle؟', 'أبي كتاب عن السياسة', 'أبي أقرأ شعر', 'مبتدئ في الذكاء الاصطناعي', 'رواية غامضة وقصيرة'];
const top = (t: (s: string) => string) =>
  '<section class="scr"><header class="tb"><div class="tb-in"><a class="brand" href="#home"><i></i>Booksle</a>' +
  '<div class="tb-a"><span class="tb-i" aria-hidden="true"></span><span class="tb-i" aria-hidden="true"></span></div></div></header>' +
  `<h1 class="hero-t">${t('وش ودّك تقرأ؟')}</h1>` +
  `<a class="search big" href="#browse" style="text-decoration:none"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>${t('ابحث بالعنوان، الكاتب، الموضوع أو ISBN')}</a>` +
  `<div class="adv"><h2>${t('شريك القراءة')}</h2><p>${t('قل له وش في بالك، يسألك كم سؤال لين يفهمك، وبعدها يحط لك ٣ كتب ملفوفة على رف، وتقشّرها بنفسك.')}</p>` +
  '<div class="chips">' + chips.map((q, i) => `<button class="chip${i ? '' : ' pri'}" type="button">${t(q)}</button>`).join('') + '</div></div></section>';
export const homeFirst = top((s) => s);
export const homeFirstEn = top(E);
// Tab labels for the English page, set before first paint (app.en.js sets the same ones again from T()).
export const tabsEn: Record<string, string> = { nav: 'Navigation', home: 'Home', advisor: 'Reading partner', browse: 'Browse', library: 'Library', me: 'Profile' };
