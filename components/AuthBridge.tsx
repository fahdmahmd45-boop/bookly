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
      async signUp(email: string, password: string, name: string) {
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: location.origin + '/#library' } });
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
      async signOut() {
        await sb.auth.signOut();
      },
      async load() {
        const u = await current();
        if (!u) return null;
        const { data, error } = await sb.from('user_state').select('state').eq('user_id', u.id).maybeSingle();
        if (error) throw error;
        return data?.state ?? null;
      },
      async save(state: unknown) {
        const u = await current();
        if (!u) return;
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
