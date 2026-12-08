# Booksle — Design System and new-screen specs

Approved 7 Dec 2026. Coding chats follow this file. It organises the current look; it does not rebrand it.
Approved images: https://claude.ai/artifact/1yqKxgRjDae51gpteSNbL1 (each section names its image; only the chosen option is shown).

## 0. Fixed rules
- Font: Thmanyah Sans, **regular (400) only**. Remove every `font-weight` 500/600/700/800 (45 places in `globals.css`); they render nothing because `font-synthesis:none`.
- Colors: keep the current tokens in `globals.css` (`--bg --card --ink --mut --line --soft --acc --acc-ink --acc2 --gold`). No new colors.
- No decorative gradients, glow, or emoji in new UI. The existing top bar (`.tb-in`) stays as it is.
- Every screen ships in dark and light, at 390px and at desktop (1280px).
- RTL first. Use `inline-start/end`, never left/right, for anything that should flip with the language.

## 1. Tokens

| Token | Values |
|---|---|
| Spacing | 4 · 8 · 12 · 16 · 24 · 32 (nothing else) |
| Page side margin | 18 mobile (already used everywhere) · 32 desktop |
| Section gap | 24 between sections · 16 inside cards · 12 compact |
| Type (size / line-height) | 12/1.5 caption · 13/1.5 meta · 14/1.4 controls · 15/1.6 body · 17/1.45 card title · 20/1.3 section or sheet title · 24/1.25 page title · 28/1.2 display · 34/1.1 big numbers. Minimum 12; 11 only for tab-bar labels. One exception: the session timer is 64. |
| Buttons | L 50 (`.btn` main action) · M 44 (all other buttons, `.btn.sm`, `.ib`, status buttons, ask button) |
| Tap area | Every tappable thing is at least 44×44. A smaller visual (36px top-bar icon, 40px chip) gets an invisible hit area: `position:relative` + `::after{content:"";position:absolute;inset:-4px}` |
| Inputs | 48 tall (forms and search) |
| Corner radius | 6 tags · 10 segment button · 12 inputs and small buttons · 14 buttons · 18 cards and groups · 24 sheets · 999 pill · 50% circle. Covers keep `3px 7px 7px 3px` (small) / `3px 9px 9px 3px` (large). |
| Icons | 16 inline · 18 in buttons and rows · 20 top bar · 24 tab bar. Stroke 1.8. |
| Avatars | 24 inline (reviews) · 36 lists · 48 rows · 84 profile header |
| Covers (2:3 always) | 40 mini · 56 list row · 104–120 shelf rail · 3-column grid (~110 at 390) · 180 book page mobile / 240 desktop |
| Desktop content width | 1120 for home, book, library, profile · 720 for single-column pages (reading partner, settings, forms, session screens) |

## 2. Loading and movement
- **No jumps.** Every cover and avatar has a fixed box (width + `aspect-ratio`) with `background:var(--soft)` before the image loads. Sections that load later (book-page reviews, shelves) reserve a `min-height`.
- **Skeletons:** static blocks in `--soft`, the exact size of the final content (text lines 12px tall, radius 6). No shimmer, no glow. Show after 150ms only, so fast loads don't flash.
- **Page change:** keep the existing 150ms fade (view transition). Every page opens scrolled to the top.
- **Reading partner:** opens at the top. It scrolls to the newest message only after the reader sends one. (Today it lands about 53px down.)
- **Book page:** today it grows from 2178 to 2351px about 0.3s after opening. Reserve the space.
- `prefers-reduced-motion: reduce` removes all motion: pulses, fades, the refresh ring.

## 3. Existing pages: apply the system (no feature added or removed)
Images: `stage2-mobile.png`, `stage2-desktop-dark.png`, `stage2-desktop-light.png`.

| Area | Change |
|---|---|
| All pages | Font sizes onto the scale; tap areas 44; corner radius per the table |
| Top bar | Scan icon only on home and my library. Account icon always last. On profile, only the settings icon. Back button on every non-root page. |
| Home | Search 48; section gap 24 |
| Book page | Status, ask and small buttons all 44 (today 46 / 40 / 50 in one screen) |
| Reading partner | Suggestion chips use the home style: first one `--acc` filled, the rest neutral (`--card`, `--line` border). Opens at the top. |
| Desktop | Content widths per the tokens table (today it differs on every page) |

## 4. New screens

### A. Reading sessions (option أ) — `final-A-sessions.png`
| Screen | Spec |
|---|---|
| Session | Top bar «جلسة قراءة» + back. Cover 132 centred, title 20, meta 13 «غازي القصيبي · وقفت عند صفحة ١١٨». Timer 64, tabular numbers, centred in the free space; «بدأت ٩:١٢ م» 13 under it. Bottom: two buttons in a 2-column grid, gap 12: «إيقاف مؤقت» (`.btn`) and «إنهاء» (`.btn.pri`). Paused: the first button becomes «استئناف» and the timer turns `--mut`. |
| End of session | Bottom sheet over the session. Title «خلّصت الجلسة» 20 + duration on the other end. Meta line: book · start–end time. «من صفحة» / «إلى صفحة» inputs side by side (48); «من» is prefilled with the last saved page. Live line «قرأت ٢٤ صفحة». «حفظ الجلسة» `.btn.pri` full width; «تجاهل الجلسة» text button. |
| Add past session | Bottom sheet from the book page. Book row (cover 40 + title). «متى»: chips «اليوم / أمس / تاريخ ثاني» (44); the third opens the date picker. «كم دقيقة» + «كم صفحة» side by side. «أضف الجلسة» `.btn.pri`. |
| Start: book page | When the status is «أقرأه الحين», show «ابدأ جلسة قراءة» (`.btn.acc`, full width) under the status buttons, plus a 13px line: last session, duration, last page. |
| Start: library shelf | «أقرأها الحين» rail: each cover gets a play button. 44 hit area, 34 visible circle `rgba(20,20,20,.8)` + ring `0 0 0 1px rgba(255,255,255,.28)`, bottom-start corner, same as the «أبي أقرأه» button. |
| States | Empty: no book in «أقرأها الحين» → hide the play buttons. Error on save: keep the sheet open, inline message under the button, values kept. The timer keeps running if the app is in the background (store the start time, not a counter). |

### B. Reading stats (option أ) — `final-B-stats.png`
- Lives in **my library → «الإحصائيات»** (the tab that already exists). No new navigation item.
- Top: segmented control «هذا الأسبوع / هذا الشهر».
- Four boxes in a 2×2 `.stats` grid: reading time, pages, sessions, books (numbers 24).
- «كل يوم» section: vertical bars, 7 (week) or one per day (month, scrolls sideways). Bar 20 wide, radius 5, `--ink`; today `--acc`; zero = 4px `--line`. Value 12 above each bar, day 12 under it.
- Empty: «ما سجّلت جلسات هالأسبوع» + button «ابدأ جلسة». Loading: skeleton boxes and bars at the final sizes. Error: one line + «جرّب مرة ثانية».

### C. Import library (option أ) — `final-C-import.png`
| Screen | Spec |
|---|---|
| Upload | From settings → «استيراد مكتبتك». Intro 15 `--mut`. Two source rows (Goodreads / StoryGraph) with the export path in the description; selected = 2px `--ink` ring + check. Dashed drop area (radius 18) «اختر ملف CSV» + file name once chosen. «ابدأ الاستيراد» `.btn.pri`. |
| Progress | «نطابق كتبك…» 24, «١٤٢ من ٣١٠ كتب», bar 10 tall `--ink`, three counters (found / added / not found). Note: the reader may leave; we notify when done. |
| Summary | `.kpi`: found / added / not found. «وين راحت» group: read, reading, want to read, ratings with counts. Row «١٧ كتاب ما لقيناها» → not-found list. «روح لمكتبتي» `.btn.pri`. |
| Not found | List rows: title + author, «اطلب الكتاب» `.btn.sm` (44) or «طلبته» text once sent. «اطلب الكل» at the bottom. Requested books are placed on the shelf with their status once added. |
| States | Wrong file → inline error under the drop area. Empty file → «الملف ما فيه كتب». Network error mid-import → resume from where it stopped. |

### D. Profile cover (option أ, revised) — `final-D-cover.png`
- Cover is a card under the top bar: height 140 (mobile), radius 18. Avatar 84 overlaps its bottom-start edge by 42, with a 4px `--bg` ring (no glow). Edit/follow button on the bottom-end, 44 tall.
- **Two sources:** «من كتب قرأتها» (up to 8 covers from the «قرأتها» list, shown side by side on `--soft`, covers 76 wide, gap 10) or «صورة من جهازك».
- Own profile: camera button (44, `rgba(20,20,20,.7)`) on the cover's top-start corner → sheet: «من كتب قرأتها», «صورة من جهازك», then «حرّك وكبّر» (photo only), «شيل الغلاف» (red).
- Picker: 3-column grid of read books; tap selects and numbers the order (coral circle 26); second tap removes. «استخدمها غلاف (٥)» fixed at the bottom.
- Reposition (photo only): full screen `#0b0b0c`, frame with a 2px light outline, drag to move, slider «صغّر / كبّر» (and pinch), «إلغاء» / «حفظ» at the top.
- No cover: own profile shows a `--soft` area with «أضف غلاف»; other readers see a plain `--soft` area.
- Empty «قرأتها»: message + «صورة من جهازك».
- Name 24, username 13, counts 13 stay on `--bg` under the cover, so they are always readable.

### E. Pro mark (option ب) — `final-E-pro.png`
- One mark everywhere the name appears: profile, reviews, messages, search results.
- 16px circle `--acc` with a white ribbon (8×10) inside, 6px after the name, aligned to the text.
- `role="img" aria-label="Pro"`. The name "Pro" is a placeholder until the plans are named.

### F. Pull to refresh (option ب, mobile only) — `final-F-refresh.png`
- Above the home top bar: 40px circle (`--card`, 1px `--line`), inside a 28px ring (stroke 2.5) that draws with the pull distance.
- Ring `--ink` while pulling, `--acc` when release will refresh, then spins while loading. No text.
- Threshold 72px. Not shown on desktop. Reduced motion: no spin; show the full ring until done.
