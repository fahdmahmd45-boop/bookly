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
      async sendCode(email: string) {
        const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + '/#library', shouldCreateUser: true } });
        if (error) throw error;
      },
      async signInPassword(email: string, password: string) {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return data.user;
      },
      async signUpPassword(email: string, password: string) {
        const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + '/#library' } });
        if (error) throw error;
        return { user: data.user, session: !!data.session };
      },
      async verify(email: string, token: string) {
        const { data, error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
        if (error) throw error;
        return data.user;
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
