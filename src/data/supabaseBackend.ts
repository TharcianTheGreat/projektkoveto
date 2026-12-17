import { createClient, type User as SbUser } from '@supabase/supabase-js';
import type { Area, Data, Project, Step, Table } from '../types';
import { BackendError, type Backend, type User } from './backend';
import { errorText } from '../lib/errorText';
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '../lib/reminders';

function toUser(u: SbUser | null | undefined): User | null {
  if (!u) return null;
  const name = (u.user_metadata?.name as string | undefined) || u.email?.split('@')[0] || 'Felhasználó';
  return { id: u.id, email: u.email ?? '', name };
}

function check<T>(res: { data: T; error: { message: string } | null; status?: number }): T {
  if (res.error) throw new BackendError(errorText(res.error.message), res.status);
  return res.data;
}

const PAGE = 1000; // Supabase returns at most 1000 rows per request by default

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
      const { data } = sb.auth.onAuthStateChange((event, session) => {
        // Offline, renewing an expired login fails and supabase reports "no session" without signing out.
        // Only a real sign-out may send the user back to the login screen; the login is renewed once online.
        if (!session && event !== 'SIGNED_OUT') return;
        cb(toUser(session?.user));
      });
      return () => data.subscription.unsubscribe();
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(errorText(error.message));
    },
    async signUp(email, password, name) {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { name }, emailRedirectTo: window.location.origin + window.location.pathname },
      });
      if (error) throw new Error(errorText(error.message));
      // An already registered address: Supabase answers "OK" but sends no mail (so others cannot probe
      // which addresses are registered). The sign of it is an empty identity list.
      if (data.user && !data.session && data.user.identities?.length === 0) {
        throw new Error('Ezzel az e-mail-címmel már van fiók. Jelentkezz be, vagy használd az „Elfelejtett jelszó” lehetőséget.');
      }
      return !data.session;
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + window.location.pathname,
      });
      if (error) throw new Error(errorText(error.message));
    },
    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw new Error(errorText(error.message));
    },
    async signOut() {
      // 'local': only this device logs out (the phone stays logged in when the laptop logs out).
      const { error } = await sb.auth.signOut({ scope: 'local' });
      if (error) {
        // Without internet supabase keeps the login. Forget it on this device anyway,
        // so the next person opening the app here is not logged in as this user.
        sb.auth.stopAutoRefresh();
        localStorage.removeItem(storageKey);
        localStorage.removeItem(`${storageKey}-code-verifier`);
      }
    },
    async load(): Promise<Data> {
      // Page through the rows: one request returns at most 1000, and the rest would silently be missing.
      const all = async (table: Table) => {
        const rows: unknown[] = [];
        for (let from = 0; ; from += PAGE) {
          const page = check(await sb.from(table).select('*').order('id').range(from, from + PAGE - 1)) as unknown[];
          rows.push(...page);
          if (page.length < PAGE) return rows;
        }
      };
      const [areas, projects, steps] = await Promise.all([all('areas'), all('projects'), all('steps')]);
      return { areas: areas as Area[], projects: projects as Project[], steps: steps as Step[] };
    },
    async insert(table: Table, rows: object[]) {
      if (!rows.length) return;
      // Rows loaded from the server carry user_id, newly made ones don't. Leave it out everywhere:
      // the database fills it in from the login, and a mixed list would otherwise send an empty owner.
      const clean = rows.map((r) => {
        const rest = { ...(r as Record<string, unknown>) };
        delete rest.user_id;
        return rest;
      });
      // upsert: a retried insert (after a dropped connection) must not fail on an already saved row.
      // defaultToNull false: a missing field gets the database default instead of NULL.
      check(await sb.from(table).upsert(clean, { defaultToNull: false }));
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
