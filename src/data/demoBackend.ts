import type { Area, Data, Project, Step, Table } from '../types';
import { DEFAULT_AREAS, uid, type Backend, type User } from './backend';
import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '../lib/reminders';

const KEY = 'projektkoveto-demo-v1';
const REMINDER_KEY = 'projektkoveto-demo-reminders';
const DEMO_USER: User = { id: 'demo', email: 'demo@helyi', name: 'Demó felhasználó' };

function isoDaysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function seed(): Data {
  const now = new Date().toISOString();
  const areas: Area[] = DEFAULT_AREAS.map((a, i) => ({ ...a, pos_x: null, pos_y: null, id: uid(), sort_order: i, created_at: now }));
  const byName = (n: string) => areas.find((a) => a.name === n)!.id;
  const projects: Project[] = [];
  const steps: Step[] = [];

  const add = (area: string, title: string, deadlineIn: number | null, createdAgo: number, list: [string, boolean, string[]?][]) => {
    const created = new Date(Date.now() - createdAgo * 86_400_000).toISOString();
    const p: Project = {
      id: uid(), area_id: byName(area), title, description: '', deadline: deadlineIn === null ? null : isoDaysFromNow(deadlineIn),
      status: 'active', created_at: created, completed_at: null, archived_at: null,
    };
    projects.push(p);
    list.forEach(([t, done, subs], i) => {
      const s: Step = {
        id: uid(), project_id: p.id, parent_id: null, title: t, label: '', description: '', deadline: null, done,
        completed_at: done ? now : null, sort_order: i, created_at: created,
      };
      steps.push(s);
      subs?.forEach((st, j) =>
        steps.push({ ...s, id: uid(), parent_id: s.id, title: st, done: done || j === 0, completed_at: done || j === 0 ? now : null, sort_order: j }),
      );
    });
  };

  add('Munka', 'Éves jelentés', 2, 30, [['Adatgyűjtés', true], ['Elemzés', true], ['Vázlat', false, ['Bevezető', 'Eredmények', 'Összegzés']], ['Leadás', false]]);
  add('Munka', 'Weboldal átalakítás', 40, 10, [['Igényfelmérés', true], ['Drótváz', false], ['Fejlesztés', false], ['Tesztelés', false], ['Élesítés', false]]);
  add('Szolgálat', 'Karácsonyi program', 15, 20, [['Helyszín', true], ['Meghívók', true], ['Program', true]]);
  add('Edzés', 'Félmaraton felkészülés', -3, 60, [['Alapozás', true], ['Tempófutások', false], ['Hosszú futás', false]]);
  add('Tanulás', 'Spanyol A2', null, 5, [['Szókincs 1–5. lecke', false], ['Nyelvtan', false]]);
  return { areas, projects, steps };
}

const looksLikeData = (v: unknown): v is Data =>
  !!v && typeof v === 'object' && ['areas', 'projects', 'steps'].every((k) => Array.isArray((v as Record<string, unknown>)[k]));

function read(): Data {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    /* storage unavailable: a fresh seed, kept in memory only */
  }
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (looksLikeData(parsed)) return parsed;
    } catch {
      /* damaged: handled below */
    }
    // Damaged data is not thrown away silently: a copy is kept, and the user is told.
    try {
      localStorage.setItem(`${KEY}-serult`, raw);
    } catch {
      /* ignore */
    }
    alert('A böngészőben tárolt demóadatok megsérültek, ezért új mintaadat töltődik be. A régi adatok másolata „projektkoveto-demo-v1-serult” néven megmaradt a böngésző tárolójában.');
  }
  const data = seed();
  write(data);
  return data;
}

function write(data: Data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* ignore: demo data simply won't persist */
  }
}

export const demoBackend: Backend = {
  mode: 'demo',
  async getUser() {
    return DEMO_USER;
  },
  onAuthChange() {
    return () => {};
  },
  async signIn() {},
  async signUp() {
    return false;
  },
  async resetPassword() {},
  async updatePassword() {},
  async signOut() {
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(REMINDER_KEY);
    } catch {
      /* ignore */
    }
  },
  async load() {
    return read();
  },
  async insert(table: Table, rows: object[]) {
    return this.update(table, rows as { id: string }[]);
  },
  async update(table: Table, rows: { id: string }[]) {
    const data = read();
    const list = data[table] as { id: string }[];
    for (const row of rows as { id: string }[]) {
      const i = list.findIndex((r) => r.id === row.id);
      if (i >= 0) list[i] = { ...list[i], ...row };
      else list.push(row);
    }
    write(data);
  },
  async remove(table: Table, ids: string[]) {
    const data = read();
    const set = new Set(ids);
    if (table === 'projects') data.steps = data.steps.filter((s) => !set.has(s.project_id));
    if (table === 'steps') data.steps = data.steps.filter((s) => !s.parent_id || !set.has(s.parent_id));
    const rec = data as unknown as Record<Table, { id: string }[]>;
    rec[table] = rec[table].filter((r) => !set.has(r.id));
    write(data);
  },
  async getReminderSettings() {
    try {
      return { ...DEFAULT_REMINDER_SETTINGS, ...JSON.parse(localStorage.getItem(REMINDER_KEY) ?? '{}') } as ReminderSettings;
    } catch {
      return { ...DEFAULT_REMINDER_SETTINGS };
    }
  },
  async saveReminderSettings(settings: ReminderSettings) {
    try {
      localStorage.setItem(REMINDER_KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  },
  async sendTestReminder(): Promise<string> {
    throw new Error('Demó módban nem megy ki e-mail. Supabase beállítása után (UTMUTATO.md, 11. lépés) működik.');
  },
};
