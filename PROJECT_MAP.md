# Booksle — project map

Short guide to where things live. Rules for working on the code: CLAUDE.md. Look and sizes: design/DESIGN_SYSTEM.md.

## Stack
Next.js on Vercel (auto-deploys `main`), Supabase (Postgres, auth, storage), GitHub Actions for batch jobs.
The app itself is plain JavaScript in `client/`, not React: Next only serves the page, the API routes and the files.

## Folders
| Path | What |
|---|---|
| `client/app.js` | The whole app: router (`route()`), pages, library, search, scan, catalogue in memory |
| `client/social.js` | Accounts, profiles, follows, reviews, messages, notifications, settings. Inlined into app.js at `/*@SOCIAL@*/` |
| `client/import.js` | Library import from another reading app. Inlined at `/*@IMPORT@*/` (not live yet) |
| `client/cover.js` | Profile cover: head of both profile pages, cover sheet, picker (#cover), reposition. Inlined at `/*@COVER@*/` |
| `client/sessions.js` | Reading sessions (#session-<id>, timer as timestamps in localStorage `bookly-sess`), past sessions, stats in my library → «الإحصائيات». Inlined at `/*@SESS@*/` |
| `client/share.js`, `client/reveal.js` | Share card and the advisor's book reveal, loaded on demand |
| `scripts/build-client.mjs` | Builds `client/*.js` into `public/*.js` and writes their hashes to `lib/assets.json`. Run before `next build`; never pipe its output into `head` |
| `app/page.tsx` | The only page: shell, home top drawn early (`homeFirst`), loader for the catalogue and app.js |
| `app/api/*` | `catalog` (catalogue file), `advisor` (reading partner), `reviews` (+ `reviews/import`), `isbn/[isbn]` (scan lookup), `cover` (cover proxy for the share card), `profile-cover` (cover photo upload, re-encoded), `push`, `session` |
| `lib/catalog.ts` | Reads the catalogue from Supabase and builds the two catalogue files |
| `lib/shell.ts` | Page shell markup and the early home top |
| `lib/supabase.ts` | Supabase URL, anon key, headers |
| `lib/ai.ts`, `lib/ai-usage.ts`, `lib/advisor-prompt.ts`, `lib/candidates.ts` | The reading partner's AI calls and their cost log (`ai_usage`) |
| `lib/review-check.ts` | Review limits, sign-in check, free abuse filter |
| `components/AuthBridge.tsx` | Supabase sign-in bridge (the only React component) |
| `public/sw.js` | Service worker: keeps versioned files (app.js?v=, catalogue?v=, covers) offline |
| `scripts/import/` | Catalogue import pipeline: crawl → enrich → promote (AI classify) → covercheck (AI). Run by `.github/workflows/import.yml` |
| `scripts/import/requests.mjs`, `subject-map.mjs` | Readers' book requests, handled automatically: catalogue → Open Library → Google Books → cover checks and category with no AI → AI only for what is left. Run by `.github/workflows/requests.yml` three times an hour; decisions in `book_request_log`; what it can't add stays in the admin page with `auto_note` |
| `scripts/qa/` | Speed and site checks run by workflows (`perf.yml`, `siteqa.yml`, `advisor-eval.yml`) |
| `data/` | Input files for imports (Goodreads, Diwan, covers) |
| `design/` | Approved design system |

## Data flow
1. The page (`app/page.tsx`, revalidated every 60 s) draws the shell, and on home the top of the page at once.
2. In parallel the browser downloads `/api/catalog?v=<hash>` (first part: lists, search, scan) and `app.js`.
3. app.js starts, draws the page, then fetches `/api/catalog?v=<hash>&part=more` (descriptions, publishers, notes,
   bios, full covers). Book, author and scan pages wait for it.
4. The catalogue is cached until its hash changes. The hash follows the database: triggers bump `catalog_stamp`
   whenever authors, works, editions or categories change, so a new book shows up within about a minute.
5. Library, profile, reviews, follows and messages are read and written per user through Supabase (RLS) and the
   API routes. A guest's library lives in localStorage (`bookly-v2`).

## Where AI is called
- **Reading partner**: `app/api/advisor` → `lib/ai.ts` (paid, logged in `ai_usage`).
- **Catalogue import**: `scripts/import/ai.mjs` (classify books, check covers; paid, logged in `ai_usage`).
- **Book requests**: `scripts/import/requests.mjs` (only when the free sources give no category, or for a reader's own cover photo; one short call each, `req-classify` / `req-covercheck`, capped by `REQUEST_AI_DAILY_USD`).
- **Reviews**: `lib/review-check.ts` → OpenAI moderation endpoint (free; abuse only).
Nothing else calls an AI.
