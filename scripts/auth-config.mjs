// Configures Supabase Auth for Bookly through the Management API:
// code-only Arabic emails, site URL, redirect allow-list, 6-digit codes, password rules.
// Needs SUPABASE_ACCESS_TOKEN (a personal access token) — stored as a GitHub secret only.
const REF = 'zreeujxmqdlelgqjgzhu';
const SITE = 'https://readbookly.vercel.app';
const OLD = 'https://bookly-jet-theta.vercel.app';
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!token) { console.error('Missing SUPABASE_ACCESS_TOKEN'); process.exit(1); }

const mail = (title, line) => `<div dir="rtl" style="font-family:-apple-system,'Segoe UI',Tahoma,sans-serif;max-width:480px;margin:0 auto;padding:28px 24px;color:#1b1b1f">
<div style="font-size:22px;font-weight:800;letter-spacing:-.3px">Booksle</div>
<h2 style="font-size:18px;margin:22px 0 8px">${title}</h2>
<p style="margin:0 0 18px;color:#555;line-height:1.7">${line}</p>
<div style="font-size:36px;font-weight:700;letter-spacing:10px;direction:ltr;text-align:center;background:#f4f1ea;border-radius:14px;padding:18px 8px">{{ .Token }}</div>
<p style="color:#8a8a8a;font-size:13px;margin-top:18px;line-height:1.7">الرمز يشتغل لمدة ١٥ دقيقة. إذا ما طلبته، تجاهل هذي الرسالة وحسابك بأمان.</p>
</div>`;

const body = {
  site_url: SITE,
  uri_allow_list: `${SITE}/**,${OLD}/**,https://*-kfupm1.vercel.app/**,http://localhost:3000/**`,
  mailer_otp_length: 6,
  mailer_otp_exp: 900,
  password_min_length: 8,
  mailer_subjects_confirmation: 'رمز تفعيل حسابك في Booksle',
  mailer_templates_confirmation_content: mail('فعّل حسابك', 'اكتب هذا الرمز في Booksle عشان نفعّل حسابك:'),
  mailer_subjects_magic_link: 'رمز الدخول إلى Booksle',
  mailer_templates_magic_link_content: mail('رمز الدخول', 'اكتب هذا الرمز في Booksle عشان تدخل حسابك:'),
  mailer_subjects_recovery: 'رمز تغيير كلمة المرور في Booksle',
  mailer_templates_recovery_content: mail('تغيير كلمة المرور', 'اكتب هذا الرمز في Booksle، وبعدها اختار كلمة مرور جديدة:'),
  mailer_subjects_email_change: 'أكّد إيميلك الجديد في Booksle',
  mailer_templates_email_change_content: mail('تأكيد الإيميل الجديد', 'اكتب هذا الرمز في Booksle عشان نعتمد إيميلك الجديد:'),
  mailer_subjects_reauthentication: 'رمز التأكيد من Booksle',
  mailer_templates_reauthentication_content: mail('تأكيد العملية', 'اكتب هذا الرمز في Booksle عشان نكمل:')
};

const api = (method, b) => fetch(`https://api.supabase.com/v1/projects/${REF}/config/auth`, {
  method, headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined
});
const r = await api('PATCH', body);
const txt = await r.text();
if (!r.ok) { console.error('PATCH failed', r.status, txt.slice(0, 500)); process.exit(1); }
const cfg = JSON.parse(txt);
const show = ['site_url', 'uri_allow_list', 'mailer_otp_length', 'mailer_otp_exp', 'password_min_length', 'mailer_autoconfirm', 'smtp_host', 'smtp_sender_name'];
for (const k of show) console.log(k.padEnd(22), JSON.stringify(cfg[k]));
for (const k of Object.keys(body).filter((k) => k.startsWith('mailer_templates'))) console.log(k.padEnd(48), cfg[k]?.includes('{{ .Token }}') ? 'code ✓' : 'NOT UPDATED');
