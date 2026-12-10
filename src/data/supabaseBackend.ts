import { createClient, type User as SbUser } from '@supabase/supabase-js';
import type { Area, Data, Project, Step, Table } from '../types';
import type { Backend, User } from './backend';
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '../lib/reminders';

function toUser(u: SbUser | null | undefined): User | null {
  if (!u) return null;
  const name = (u.user_metadata?.name as string | undefined) || u.email?.split('@')[0] || 'Felhasználó';
  return { id: u.id, email: u.email ?? '', name };
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export function createSupabaseBackend(url: string, anonKey: string): Backend {
  const sb = createClient(url, anonKey);
  // supabase-js keeps the login in localStorage under this key
  const storageKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
  const storedSessionUser = (): SbUser | null => {
    try {
      return (JSON.parse(localStorage.getItem(storageKey) ?? 'null') as { user?: SbUser } | null)?.user ?? null;
    } catch {
      return null;
    }
  };
  return {
    mode: 'supabase',
    async getUser() {
      // Offline, renewing an expired login keeps retrying for ~30 s. Don't make the app wait for it:
      // after 3 s carry on with the stored login (it is renewed automatically once the connection is back).
      const timeout = new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), 3000));
      const res = await Promise.race([sb.auth.getSession(), timeout]);
      if (res === 'timeout') return toUser(storedSessionUser());
      const { data, error } = res;
      if (data.session) return toUser(data.session.user);
      const noConnection = !navigator.onLine || error?.name === 'AuthRetryableFetchError' || /fetch|network/i.test(error?.message ?? '');
      if (error && noConnection) return toUser(storedSessionUser());
      return null;
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_e, session) => cb(toUser(session?.user)));
      return () => data.subscription.unsubscribe();
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Hibás e-mail cím vagy jelszó.' : error.message);
    },
    async signUp(email, password, name) {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { name }, emailRedirectTo: window.location.origin + window.location.pathname },
      });
      if (error) throw new Error(error.message);
      return !data.session;
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname,
      });
      if (error) throw new Error(error.message);
    },
    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      await sb.auth.signOut();
    },
    async load(): Promise<Data> {
      const [areas, projects, steps] = await Promise.all([
        sb.from('areas').select('*'),
        sb.from('projects').select('*'),
        sb.from('steps').select('*'),
      ]);
      return {
        areas: check(areas) as Area[],
        projects: check(projects) as Project[],
        steps: check(steps) as Step[],
      };
    },
    async insert(table: Table, rows: object[]) {
      if (!rows.length) return;
      // upsert: a retried insert (after a dropped connection) must not fail on an already saved row
      check(await sb.from(table).upsert(rows));
    },
    async update(table: Table, rows) {
      const results = await Promise.all(rows.map(({ id, ...patch }) => sb.from(table).update(patch).eq('id', id)));
      results.forEach(check);
    },
    async remove(table: Table, ids: string[]) {
      if (!ids.length) return;
      check(await sb.from(table).delete().in('id', ids));
    },
    async getReminderSettings() {
      const row = check(await sb.from('reminder_settings').select('email_enabled, days_before, include_steps, time_zone').maybeSingle());
      return { ...DEFAULT_REMINDER_SETTINGS, ...(row ?? {}) } as ReminderSettings;
    },
    async saveReminderSettings(settings: ReminderSettings) {
      const userId = (await sb.auth.getSession()).data.session?.user.id;
      if (!userId) throw new Error('Nem vagy bejelentkezve.');
      const { email_enabled, days_before, include_steps, time_zone } = settings;
      check(await sb.from('reminder_settings').upsert({
        user_id: userId, email_enabled, days_before, include_steps, time_zone, updated_at: new Date().toISOString(),
      }));
    },
    async sendTestReminder() {
      const { data, error } = await sb.functions.invoke<{ to?: string; error?: string }>('deadline-reminders', { body: { test: true } });
      if (error) {
        // The function's own error message is in the response body.
        const ctx = (error as { context?: Response }).context;
        let msg = '';
        try {
          msg = ((await ctx?.json()) as { error?: string } | undefined)?.error ?? '';
        } catch {
          /* not JSON */
        }
        if (ctx?.status === 404 || /not found/i.test(error.message)) {
          throw new Error('Az e-mail küldő még nincs telepítve a Supabase-ben (UTMUTATO.md, 11. lépés).');
        }
        throw new Error(msg || 'Nem sikerült elérni az e-mail küldőt. Van internetkapcsolat?');
      }
      return data?.to ?? '';
    },
  };
}
