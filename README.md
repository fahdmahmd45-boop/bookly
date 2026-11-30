# Bookly

منصة لاكتشاف الكتب ومكتبة شخصية بالعربي والإنجليزي. Bookly ما يبيع كتب.

## التقنية
- **Next.js** على Vercel (منطقة `fra1`)
- **Supabase** (Postgres) للفهرس: `authors`, `categories`, `works`, `editions`, `user_state`
- **شريك القراءة**: `POST /api/advisor` يكلّم Claude API من السيرفر، ويرشّح من الفهرس فقط
- **السكانر**: كاميرا مباشرة (`getUserMedia`) مع BarcodeDetector أو ZXing (iPhone)
- **ISBN**: `GET /api/isbn/:isbn` يدوّر في الفهرس، وبعدها Google Books وOpen Library

## متغيرات البيئة
انسخ `.env.example`. المفاتيح السرية (`ANTHROPIC_API_KEY`, `GOOGLE_BOOKS_API_KEY`) تنحط في Vercel بس، لا تنحط في الكود.

## تشغيل محلي
```
npm install
npm run dev
```
