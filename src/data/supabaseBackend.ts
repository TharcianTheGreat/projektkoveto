import { createClient, type User as SbUser } from '@supabase/supabase-js';
import type { Area, Data, Project, Step, Table } from '../types';
import type { Backend, User } from './backend';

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
  return {
    mode: 'supabase',
    async getUser() {
      const { data } = await sb.auth.getSession();
      return toUser(data.session?.user);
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
      check(await sb.from(table).insert(rows));
    },
    async update(table: Table, rows) {
      const results = await Promise.all(rows.map(({ id, ...patch }) => sb.from(table).update(patch).eq('id', id)));
      results.forEach(check);
    },
    async remove(table: Table, ids: string[]) {
      if (!ids.length) return;
      check(await sb.from(table).delete().in('id', ids));
    },
  };
}
