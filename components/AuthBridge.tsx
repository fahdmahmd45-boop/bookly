'use client';
import { useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

// Exposes a tiny auth + sync API to the vanilla app (public/app.js) as window.BooklyAuth.
export default function AuthBridge() {
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    const sb = createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'bookly-auth' }
    });
    const current = async () => (await sb.auth.getSession()).data.session?.user ?? null;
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
      async rpc(fn: string, args: Record<string, unknown> = {}) {
        const { data, error } = await sb.rpc(fn, args);
        if (error) throw error;
        return data;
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
        const stale = (old || []).map((f) => `${u.id}/${f.name}`).filter((p) => p !== path);
        if (stale.length) await sb.storage.from('avatars').remove(stale);
        return url;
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
        const { data, error } = await sb.from('reviews').select('id,work_id,rating,body,spoiler,likes,read_on,created_at,on_book')
          .eq('user_id', userId).eq('status', 'published').order('read_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(300);
        if (error) throw error;
        return data;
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
        await sb.auth.signOut();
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
    });
    window.dispatchEvent(new Event('bookly-auth-ready'));
    return () => sub.subscription.unsubscribe();
  }, []);
  return null;
}
