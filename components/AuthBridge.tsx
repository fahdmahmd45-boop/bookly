'use client';
import { useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

// Exposes a tiny auth + sync API to the vanilla app (public/app.js) as window.BooklyAuth.
export default function AuthBridge() {
  useEffect(() => {
    const w = window as any;
    if (w.__BOOKLY_MOVING) return;
    let off = () => {};
    const start = () => { off = run() || (() => {}); };
    if (w.__mvp) w.__mvp.then(start, start); else start();
    return () => off();
  }, []);
  return null;
}

function run() {
  {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    const sb = createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'bookly-auth' }
    });
    const current = async () => (await sb.auth.getSession()).data.session?.user ?? null;
    /* «خلّني مسجّل»: the server keeps the newest refresh token in an httpOnly cookie (see /api/session) */
    const remember = () => { try { return localStorage.getItem('bookly-remember') !== '0'; } catch { return true; } };
    let savedRt = '', signingOut = false;
    const sessionApi = (body: Record<string, unknown>, token?: string) => fetch('/api/session', {
      method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body)
    });
    const rememberSession = async (s: { access_token: string; refresh_token: string }) => {
      if (signingOut || !remember() || !s.refresh_token || s.refresh_token === savedRt) return;
      savedRt = s.refresh_token;
      try { const r = await sessionApi({ action: 'save', refresh_token: s.refresh_token }, s.access_token); if (!r.ok) savedRt = ''; } catch { savedRt = ''; }
    };
    const restoreSession = async () => {
      try {
        const r = await sessionApi({ action: 'restore' });
        const j = await r.json();
        if (j && j.session) { const { error } = await sb.auth.setSession(j.session); return !error; }
      } catch { /* offline: try again next time */ }
      return false;
    };
    const api = {
      user: current,
      async token() {
        return (await sb.auth.getSession()).data.session?.access_token ?? null;
      },
      async signIn(email: string, password: string) {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return data.user;
      },
      async signUp(email: string, password: string, name: string, username?: string) {
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name, username: (username || '').toLowerCase() }, emailRedirectTo: location.origin + '/#library' } });
        if (error) throw error;
        // Supabase hides "already registered" behind an empty identities list
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw Object.assign(new Error('User already registered'), { code: 'user_already_exists' });
        return { user: data.user, session: !!data.session };
      },
      async sendLoginCode(email: string) {
        const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
        if (error) throw error;
      },
      async sendResetCode(email: string) {
        const { error } = await sb.auth.resetPasswordForEmail(email);
        if (error) throw error;
      },
      async resendSignup(email: string) {
        const { error } = await sb.auth.resend({ type: 'signup', email });
        if (error) throw error;
      },
      async verify(email: string, token: string, type: 'signup' | 'email' | 'recovery') {
        let r = await sb.auth.verifyOtp({ email, token, type });
        if (r.error && type === 'signup') r = await sb.auth.verifyOtp({ email, token, type: 'email' });
        if (r.error) throw r.error;
        return r.data.user;
      },
      async updatePassword(password: string) {
        const { data, error } = await sb.auth.updateUser({ password });
        if (error) throw error;
        return data.user;
      },
      async updateName(name: string) {
        const { data, error } = await sb.auth.updateUser({ data: { name } });
        if (error) throw error;
        return data.user;
      },
      async linkIsbn(isbn: string, work: string, lang: string) {
        const { data, error } = await sb.rpc('link_isbn', { p_isbn: isbn, p_work: work, p_lang: lang });
        if (error) throw error;
        return !!data;
      },
      /* ---- social: profile, follows, likes, reports, diary ---- */
      async uid() { return (await current())?.id ?? null; },
      /* ms: give the request up after this long (code 'timeout'). A request that hangs never fails by itself, so
         without it a page waiting on it would show its loader for ever. */
      async rpc(fn: string, args: Record<string, unknown> = {}, ms?: number) {
        if (!ms) {
          const { data, error } = await sb.rpc(fn, args);
          if (error) throw error;
          return data;
        }
        const ac = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        const late = new Promise<never>((_, reject) => {
          timer = setTimeout(() => { ac.abort(); reject(Object.assign(new Error('timeout'), { code: 'timeout' })); }, ms);
        });
        try {
          const { data, error } = await Promise.race([sb.rpc(fn, args).abortSignal(ac.signal), late]);
          if (error) throw error;
          return data;
        } finally { clearTimeout(timer); }
      },
      /* Messages sent to this reader, as they arrive (Realtime on public.messages). Only rows the reader may read
         reach them (policy messages_own_select) and the text in them is encrypted, so this is only a signal to fetch.
         Returns a function that stops listening. */
      dmListen(cb: (m: { id: number; sender: string }) => void) {
        let ch: ReturnType<typeof sb.channel> | null = null, dead = false;
        current().then((u) => {
          if (dead || !u) return;
          ch = sb.channel('dm-' + u.id)
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'recipient=eq.' + u.id },
              (p: any) => { try { cb({ id: p.new.id, sender: p.new.sender }); } catch { /* the page's own error */ } })
            .subscribe();
        }).catch(() => {});
        return () => { dead = true; if (ch) sb.removeChannel(ch); };
      },
      // Push notifications for messages and follow requests. 'need-install': iPhone/iPad outside the home-screen app.
      async pushState() {
        if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
          const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
          return ios ? 'need-install' : 'unsupported';
        }
        if (Notification.permission === 'denied') return 'denied';
        try { const reg = await navigator.serviceWorker.getRegistration(); const s = reg && await reg.pushManager.getSubscription(); return s ? 'on' : 'off'; } catch { return 'off'; }
      },
      async pushOn() {
        // the permission prompt must come straight from the tap (iPhone refuses it after any await)
        if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return api.pushState();
        if (Notification.permission === 'denied') return 'denied';
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
        const reg = await navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready);
        let sub = await reg.pushManager.getSubscription();
        if (!sub) {
          const { key } = await fetch('/api/push').then((r) => r.json());
          const raw = atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4));
          sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, (c) => c.charCodeAt(0)) });
        }
        const j = sub.toJSON();
        const { error } = await sb.rpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth });
        if (error) throw error;
        return 'on';
      },
      async pushOff() {
        try {
          const reg = await navigator.serviceWorker.getRegistration(); const s = reg && await reg.pushManager.getSubscription();
          if (s) { await sb.rpc('push_unsubscribe', { p_endpoint: s.endpoint }); await s.unsubscribe(); }
        } catch { /* already off */ }
        return 'off';
      },
      async me() {
        const u = await current(); if (!u) return null;
        const { data, error } = await sb.from('profiles').select('*').eq('id', u.id).maybeSingle();
        if (error) throw error;
        return data;
      },
      async updateProfile(patch: Record<string, unknown>) {
        const u = await current(); if (!u) throw new Error('auth');
        const { data, error } = await sb.from('profiles').update(patch).eq('id', u.id).select('*').single();
        if (error) throw Object.assign(new Error(error.message), { code: error.code });
        return data;
      },
      async uploadAvatar(blob: Blob) {
        const u = await current(); if (!u) throw new Error('auth');
        const path = `${u.id}/${Date.now().toString(36)}.jpg`;
        const { error } = await sb.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
        if (error) throw error;
        const url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
        const { data: old } = await sb.storage.from('avatars').list(u.id, { limit: 50 });
        const stale = (old || []).filter((f) => !f.name.startsWith('cover-')).map((f) => `${u.id}/${f.name}`).filter((p) => p !== path);   // the cover photo lives here too
        if (stale.length) await sb.storage.from('avatars').remove(stale);
        return url;
      },
      // A photo of a book's spine for the reader's own shelf: one file per book, the old one goes when a new one comes.
      // Path: <user>/<work id>-<time>.jpg in the 'spines' bucket (only the owner can write; the link is public like covers).
      async uploadSpine(workId: string, blob: Blob) {
        const u = await current(); if (!u) throw new Error('auth');
        const safe = workId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
        const path = `${u.id}/${safe}-${Date.now().toString(36)}.jpg`;
        const { error } = await sb.storage.from('spines').upload(path, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
        if (error) throw error;
        const { data: old } = await sb.storage.from('spines').list(u.id, { limit: 100, search: `${safe}-` });
        const stale = (old || []).filter((f) => f.name.startsWith(`${safe}-`)).map((f) => `${u.id}/${f.name}`).filter((p) => p !== path);
        if (stale.length) await sb.storage.from('spines').remove(stale);
        return sb.storage.from('spines').getPublicUrl(path).data.publicUrl;
      },
      // A spine photo shared with every reader: a copy under <user>/shared/, so the photo on the reader's own shelf can
      // change or go without touching it. It waits for an admin (share_spine); unshare takes the row and the file away.
      async shareSpine(workId: string, blob: Blob, aspect: number) {
        const u = await current(); if (!u) throw new Error('auth');
        const safe = workId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80), dir = `${u.id}/shared`;
        const path = `${dir}/${safe}-${Date.now().toString(36)}.jpg`;
        const { error } = await sb.storage.from('spines').upload(path, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
        if (error) throw error;
        const { error: e2 } = await sb.rpc('share_spine', { p_work: workId, p_path: path, p_aspect: aspect });
        if (e2) { await sb.storage.from('spines').remove([path]); throw e2; }
        const { data: old } = await sb.storage.from('spines').list(dir, { limit: 100, search: `${safe}-` });
        const stale = (old || []).filter((f) => f.id && f.name.startsWith(`${safe}-`)).map((f) => `${dir}/${f.name}`).filter((p) => p !== path);
        if (stale.length) await sb.storage.from('spines').remove(stale);
      },
      async unshareSpine(workId: string) {
        const u = await current(); if (!u) return;
        const { error } = await sb.rpc('unshare_spine', { p_work: workId });
        if (error) throw error;
        const safe = workId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80), dir = `${u.id}/shared`;
        const { data: files } = await sb.storage.from('spines').list(dir, { limit: 100, search: `${safe}-` });
        const mine = (files || []).filter((f) => f.id && f.name.startsWith(`${safe}-`)).map((f) => `${dir}/${f.name}`);
        if (mine.length) await sb.storage.from('spines').remove(mine);
      },
      // the approved spines of these books, for every reader's shelf
      async sharedSpines(ids: string[]) {
        if (!ids.length) return [];
        const { data, error } = await sb.from('shared_spines').select('work_id,path,aspect').eq('status', 'approved').in('work_id', ids.slice(0, 300));
        if (error) throw error;
        return (data || []).map((r) => ({ id: r.work_id as string, u: sb.storage.from('spines').getPublicUrl(r.path as string).data.publicUrl, a: r.aspect as number }));
      },
      spineUrl(path: string) { return sb.storage.from('spines').getPublicUrl(path).data.publicUrl; },
      // A reader's photo of a cover the catalogue lacks: <user>/<work>-<lang>-<time>.jpg in 'cover-suggestions'. The reader
      // sees it at once; it becomes the edition's cover for everyone once an admin approves it (suggest_cover / admin_cover).
      async suggestCover(workId: string, lang: string, blob: Blob) {
        const u = await current(); if (!u) throw new Error('auth');
        const l = lang === 'en' ? 'en' : 'ar', safe = workId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80), pre = `${safe}-${l}-`;
        const path = `${u.id}/${pre}${Date.now().toString(36)}.jpg`;
        const { error } = await sb.storage.from('cover-suggestions').upload(path, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
        if (error) throw error;
        const { error: e2 } = await sb.rpc('suggest_cover', { p_work: workId, p_lang: l, p_path: path });
        if (e2) { await sb.storage.from('cover-suggestions').remove([path]); throw e2; }
        const { data: old } = await sb.storage.from('cover-suggestions').list(u.id, { limit: 100, search: pre });
        const stale = (old || []).filter((f) => f.name.startsWith(pre)).map((f) => `${u.id}/${f.name}`).filter((p) => p !== path);
        if (stale.length) await sb.storage.from('cover-suggestions').remove(stale);
        return sb.storage.from('cover-suggestions').getPublicUrl(path).data.publicUrl;
      },
      async unsuggestCover(workId: string, lang: string) {
        const u = await current(); if (!u) return;
        const l = lang === 'en' ? 'en' : 'ar';
        const { error } = await sb.rpc('unsuggest_cover', { p_work: workId, p_lang: l });
        if (error) throw error;
        const safe = workId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80), pre = `${safe}-${l}-`;
        const { data: files } = await sb.storage.from('cover-suggestions').list(u.id, { limit: 100, search: pre });
        const mine = (files || []).filter((f) => f.name.startsWith(pre)).map((f) => `${u.id}/${f.name}`);
        if (mine.length) await sb.storage.from('cover-suggestions').remove(mine);   // an approved cover's file stays: the storage rule keeps it
      },
      // the reader's own cover photos, whatever their review state
      async myCovers() {
        const u = await current(); if (!u) return [];
        const { data, error } = await sb.from('cover_suggestions').select('work_id,lang,path,status').eq('user_id', u.id).limit(500);
        if (error) throw error;
        return (data || []).map((r) => ({ id: r.work_id as string, l: r.lang as string, st: r.status as string, u: sb.storage.from('cover-suggestions').getPublicUrl(r.path as string).data.publicUrl }));
      },
      // A cover photo for a book the reader added themselves (not in the catalogue): theirs alone, so no review.
      // <user>/own-<book>-<time>.jpg in 'cover-suggestions'; the old photo of the same book goes.
      async uploadOwnCover(bookId: string, blob: Blob) {
        const u = await current(); if (!u) throw new Error('auth');
        const pre = `own-${bookId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60)}-`, path = `${u.id}/${pre}${Date.now().toString(36)}.jpg`;
        const { error } = await sb.storage.from('cover-suggestions').upload(path, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
        if (error) throw error;
        const { data: old } = await sb.storage.from('cover-suggestions').list(u.id, { limit: 100, search: pre });
        const stale = (old || []).filter((f) => f.name.startsWith(pre)).map((f) => `${u.id}/${f.name}`).filter((p) => p !== path);
        if (stale.length) await sb.storage.from('cover-suggestions').remove(stale);
        return sb.storage.from('cover-suggestions').getPublicUrl(path).data.publicUrl;
      },
      // a cover photo the reader already uploaded (for a book they added themselves) offered for a catalogue edition
      async suggestCoverPath(workId: string, lang: string, path: string) {
        const { error } = await sb.rpc('suggest_cover', { p_work: workId, p_lang: lang === 'en' ? 'en' : 'ar', p_path: path });
        if (error) throw error;
      },
      coverSugUrl(path: string) { return sb.storage.from('cover-suggestions').getPublicUrl(path).data.publicUrl; },
      async removeSpine(workId: string) {
        const u = await current(); if (!u) return;
        const safe = workId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
        const { data: files } = await sb.storage.from('spines').list(u.id, { limit: 100, search: `${safe}-` });
        const mine = (files || []).filter((f) => f.name.startsWith(`${safe}-`)).map((f) => `${u.id}/${f.name}`);
        if (mine.length) await sb.storage.from('spines').remove(mine);
      },
      async follow(targetId: string) {
        const u = await current(); if (!u) throw new Error('auth');
        const { data, error } = await sb.from('follows').insert({ follower: u.id, following: targetId }).select('status').single();
        if (error) throw error;
        return data.status as string;
      },
      async unfollow(targetId: string) {
        const u = await current(); if (!u) throw new Error('auth');
        const { error } = await sb.from('follows').delete().eq('follower', u.id).eq('following', targetId);
        if (error) throw error;
      },
      async acceptFollower(fromId: string) {
        const u = await current(); if (!u) throw new Error('auth');
        const { error } = await sb.from('follows').update({ status: 'accepted' }).eq('follower', fromId).eq('following', u.id);
        if (error) throw error;
      },
      async removeFollower(fromId: string) {
        const u = await current(); if (!u) throw new Error('auth');
        const { error } = await sb.from('follows').delete().eq('follower', fromId).eq('following', u.id);
        if (error) throw error;
      },
      async diary(userId: string) {
        const u = await current();
        const own = !!u && u.id === userId;
        const { data, error } = await sb.from('reviews').select('id,work_id,rating,body,liked,disliked,for_whom,spoiler,likes,read_on,created_at,on_book,status')
          .eq('user_id', userId).in('status', own ? ['published', 'pending'] : ['published']).order('read_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(300);
        if (error) throw error;
        return data;
      },
      // An optional cover photo goes to the reader's own folder in the public «requests» bucket first; a failed upload
      // still sends the request without it.
      async requestBook(req: { title: string; author?: string; isbn?: string; note?: string; cover?: Blob | null }) {
        const u = await current(); if (!u) throw new Error('auth');
        let cover_path: string | null = null;
        if (req.cover) {
          const path = `${u.id}/${Date.now().toString(36)}.jpg`;
          const { error: ue } = await sb.storage.from('requests').upload(path, req.cover, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
          if (!ue) cover_path = path;
        }
        const { data, error } = await sb.from('book_requests').insert({ user_id: u.id, title: req.title, author: req.author || null, isbn: req.isbn || null, note: req.note || null, cover_path }).select('id').single();
        if (error) { const e: any = new Error(error.message); e.code = error.code; throw e; }
        return (data?.id as string) || null;   // the reader's own copy of the book remembers its request (reqSync)
      },
      requestCoverUrl(path: string) { return sb.storage.from('requests').getPublicUrl(path).data.publicUrl; },
      async myRequests() {
        const u = await current(); if (!u) return [];
        const { data } = await sb.from('book_requests').select('id,title,author,status,work_id,admin_note,created_at').eq('user_id', u.id).order('created_at', { ascending: false }).limit(50);
        return data || [];
      },
      async myReview(workId: string) {
        const u = await current(); if (!u) return null;
        const { data } = await sb.from('reviews').select('*').eq('user_id', u.id).eq('work_id', workId).maybeSingle();
        return data;
      },
      async myLikes(ids: string[]) {
        const u = await current(); if (!u || !ids.length) return [];
        const { data } = await sb.from('review_likes').select('review_id').eq('user_id', u.id).in('review_id', ids);
        return (data || []).map((r) => r.review_id as string);
      },
      async like(reviewId: string, on: boolean) {
        const u = await current(); if (!u) throw new Error('auth');
        const q = on ? sb.from('review_likes').insert({ review_id: reviewId, user_id: u.id }) : sb.from('review_likes').delete().eq('review_id', reviewId).eq('user_id', u.id);
        const { error } = await q;
        if (error && error.code !== '23505') throw error;
      },
      async report(reviewId: string, reason: string) {
        const u = await current(); if (!u) throw new Error('auth');
        const { error } = await sb.from('review_reports').insert({ review_id: reviewId, reporter: u.id, reason: reason.slice(0, 300) });
        if (error && error.code !== '23505') throw error;
      },
      async deleteReview(id: string) {
        const { error } = await sb.from('reviews').delete().eq('id', id);
        if (error) throw error;
      },
      async signOut() {
        signingOut = true;
        await api.pushOff(); // a signed-out phone gets no more notifications for this account
        try { await sessionApi({ action: 'clear' }); } catch { /* cookie expires on its own */ }
        await sb.auth.signOut();
        signingOut = false; savedRt = '';
      },
      // Deletes the member's account for good: their photo files first (storage), then the login,
      // which removes profile, reviews, likes, follows, messages, requests, blocks and saved library (cascades).
      async deleteAccount() {
        const u = await current(); if (!u) throw new Error('auth');
        try {
          const { data: files } = await sb.storage.from('avatars').list(u.id, { limit: 100 });
          if (files && files.length) await sb.storage.from('avatars').remove(files.map((f) => `${u.id}/${f.name}`));
          const { data: rq } = await sb.storage.from('requests').list(u.id, { limit: 100 });
          if (rq && rq.length) await sb.storage.from('requests').remove(rq.map((f) => `${u.id}/${f.name}`));
          // spine photos (one per book, so there can be more than one page), then the copies shared with everyone
          for (const dir of [u.id, `${u.id}/shared`]) for (let i = 0; i < 20; i++) {
            const { data: sp } = await sb.storage.from('spines').list(dir, { limit: 100 });
            const files = (sp || []).filter((f) => f.id);   // the shared/ folder itself is listed too, without an id
            if (!files.length) break;
            await sb.storage.from('spines').remove(files.map((f) => `${dir}/${f.name}`));
          }
        } catch { /* photos are removed best-effort; the account delete below is what matters */ }
        const { error } = await sb.rpc('delete_my_account');
        if (error) throw error;
        signingOut = true;
        try { await sessionApi({ action: 'clear' }); } catch {}
        try { await sb.auth.signOut({ scope: 'local' }); } catch {}
        signingOut = false; savedRt = '';
      },
      async setRemember(on: boolean) {
        try { localStorage.setItem('bookly-remember', on ? '1' : '0'); } catch { /* private mode */ }
        if (!on) { savedRt = ''; try { await sessionApi({ action: 'clear' }); } catch { /* ignore */ } }
        else { const { data } = await sb.auth.getSession(); if (data.session) await rememberSession(data.session); }
      },
      async load() {
        // no session yet (token refresh still waiting for the network): fail so the app retries,
        // instead of treating "couldn't ask" as "the cloud copy is empty"
        const u = await current();
        if (!u) throw new Error('auth');
        const { data, error } = await sb.from('user_state').select('state').eq('user_id', u.id).maybeSingle();
        if (error) throw error;
        return data?.state ?? null;
      },
      async save(state: unknown) {
        const u = await current();
        if (!u) throw new Error('auth');
        const { error } = await sb.from('user_state').upsert({ user_id: u.id, state, updated_at: new Date().toISOString() });
        if (error) throw error;
      }
    };
    (window as any).BooklyAuth = api;
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      // defer: never call Supabase from inside this callback
      setTimeout(() => window.dispatchEvent(new CustomEvent('bookly-auth', { detail: { user: session?.user ?? null, event } })), 0);
      if (session && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION')) setTimeout(() => rememberSession(session), 0);
    });
    // no session in this browser's storage? ask the server for the remembered one before the app starts
    (async () => {
      try {
        const { data } = await sb.auth.getSession();
        const carried = (window as any).__mvSession;
        if (!data.session && carried) { (window as any).__mvSession = null; await sb.auth.setSession(carried); }
        else if (!data.session && remember()) await restoreSession();
      } catch { /* start signed out */ }
      window.dispatchEvent(new Event('bookly-auth-ready'));
    })();
    return () => sub.subscription.unsubscribe();
  }
}
