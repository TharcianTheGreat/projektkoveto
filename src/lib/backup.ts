import type { Area, Data, Project, Step } from '../types';
import { isRecurrence } from './recurrence';
import { uid } from '../data/backend';
import { normalizeAreaColor } from './palette';
import { todayISO } from './status';

const FORMAT = 'projektkoveto-mentes';
/** When this account last downloaded a backup on this device (one key per account). */
const LAST_KEY = 'projektkoveto-last-backup-';

export interface Backup {
  format: typeof FORMAT;
  version: 1;
  exported_at: string;
  /** Whose data it is: restoring into another account gives every row a new id. */
  user_id: string;
  data: Data;
}

/** E.g. "7 terület · 5 projekt · 20 lépés"; with skipZero the empty kinds are left out. */
export function backupCounts(d: Data, skipZero = false) {
  const parts: [number, string][] = [[d.areas.length, 'terület'], [d.projects.length, 'projekt'], [d.steps.length, 'lépés']];
  return parts.filter(([n]) => !skipZero || n > 0).map(([n, w]) => `${n} ${w}`).join(' · ');
}

/** Downloads all data as a JSON file. */
export function downloadBackup(data: Data, userId: string) {
  const backup: Backup = { format: FORMAT, version: 1, exported_at: new Date().toISOString(), user_id: userId, data: clean(data).data };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `projektkoveto-mentes-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  try {
    localStorage.setItem(LAST_KEY + userId, backup.exported_at);
  } catch {
    /* ignore */
  }
}

export function lastBackupAt(userId: string): string | null {
  try {
    return localStorage.getItem(LAST_KEY + userId);
  } catch {
    return null;
  }
}

// ---------- Reading a backup file ----------
type Row = Record<string, unknown>;
const str = (v: unknown, def = '') => (typeof v === 'string' ? v : def);
const strOrNull = (v: unknown) => (typeof v === 'string' && v ? v : null);
const num = (v: unknown, def = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : def);
/** A real calendar day (no 13th month or 31 February), else null. */
const date = (v: unknown) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const [y, m, d] = v.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? v : null;
};
/** A readable moment (e.g. created_at), else the default. */
const time = (v: unknown, def: string | null) => (typeof v === 'string' && v && !Number.isNaN(Date.parse(v)) ? v : def);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
const isRow = (v: unknown): v is Row => !!v && typeof v === 'object' && isId((v as Row).id);

/** Keeps only the known fields of each row (e.g. drops user_id), fills in defaults and skips broken rows. */
function clean(raw: { areas?: unknown; projects?: unknown; steps?: unknown }): { data: Data; skipped: number } {
  let skipped = 0;
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const now = new Date().toISOString();
  // An id may appear only once in the whole file; later copies are skipped.
  const seen = new Set<string>();
  const fresh = (r: Row) => !seen.has(r.id as string) && !!seen.add(r.id as string);
  const areas: Area[] = [];
  for (const r of list(raw.areas)) {
    if (!isRow(r) || !str(r.name).trim() || !fresh(r)) { skipped++; continue; }
    areas.push({
      id: r.id as string, name: str(r.name), icon: str(r.icon), color: normalizeAreaColor(str(r.color, '#2d3a4f')),
      sort_order: num(r.sort_order), pos_x: null, pos_y: null, created_at: time(r.created_at, now)!,
    });
  }
  const projects: Project[] = [];
  for (const r of list(raw.projects)) {
    if (!isRow(r) || !str(r.title).trim() || !isId(r.area_id) || !fresh(r)) { skipped++; continue; }
    projects.push({
      id: r.id as string, area_id: r.area_id, title: str(r.title), description: str(r.description), deadline: date(r.deadline),
      status: r.status === 'archived' ? 'archived' : 'active', created_at: time(r.created_at, now)!,
      completed_at: time(r.completed_at, null), archived_at: time(r.archived_at, null), deadline_set_at: time(r.deadline_set_at, null),
      recurrence: isRecurrence(r.recurrence) ? r.recurrence : null, next_id: isId(r.next_id) ? r.next_id : null,
    });
  }
  const steps: Step[] = [];
  for (const r of list(raw.steps)) {
    const parentOk = r.parent_id === null || r.parent_id === undefined || r.parent_id === '' || isId(r.parent_id);
    if (!isRow(r) || !str(r.title).trim() || !isId(r.project_id) || !parentOk || !fresh(r)) { skipped++; continue; }
    steps.push({
      id: r.id as string, project_id: r.project_id, parent_id: strOrNull(r.parent_id), title: str(r.title), label: str(r.label),
      description: str(r.description), deadline: date(r.deadline), done: r.done === true, completed_at: time(r.completed_at, null),
      sort_order: num(r.sort_order), created_at: time(r.created_at, now)!, deadline_set_at: time(r.deadline_set_at, null),
    });
  }
  return { data: { areas, projects, steps }, skipped };
}

export interface ParsedBackup {
  exportedAt: string | null;
  userId: string | null;
  data: Data;
  skipped: number;
}

export function parseBackup(text: string): ParsedBackup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('Ez nem Projektkövető mentésfájl (nem olvasható JSON).');
  }
  const b = json as Partial<Backup> & Row;
  if (!b || typeof b !== 'object' || b.format !== FORMAT || !b.data || typeof b.data !== 'object') {
    throw new Error('Ez nem Projektkövető mentésfájl.');
  }
  const { data, skipped } = clean(b.data as unknown as Row);
  return { exportedAt: str(b.exported_at) || null, userId: str(b.user_id) || null, data, skipped };
}

/**
 * What a restore would add: the items of the backup that are missing now. Existing items are not changed.
 * Items whose area/project/parent step is missing from both are left out. A backup of another account
 * is added as a copy (with new ids), so it never clashes with that account's data.
 */
export function planRestore(current: Data, backup: ParsedBackup, userId: string): { add: Data; leftOut: number; copy: boolean } {
  let src = backup.data;
  const copy = !!backup.userId && backup.userId !== userId;
  if (copy) {
    const ids = new Map<string, string>();
    const map = (id: string) => ids.get(id) ?? (ids.set(id, uid()), ids.get(id)!);
    src = {
      areas: src.areas.map((a) => ({ ...a, id: map(a.id) })),
      projects: src.projects.map((p) => ({ ...p, id: map(p.id), area_id: map(p.area_id), next_id: p.next_id ? map(p.next_id) : null })),
      steps: src.steps.map((s) => ({ ...s, id: map(s.id), project_id: map(s.project_id), parent_id: s.parent_id && map(s.parent_id) })),
    };
  }
  const missing = <T extends { id: string }>(list: T[], have: T[]) => {
    const ids = new Set(have.map((r) => r.id));
    return list.filter((r) => !ids.has(r.id));
  };
  const areas = missing(src.areas, current.areas);
  const areaIds = new Set([...current.areas, ...areas].map((a) => a.id));
  const projects = missing(src.projects, current.projects).filter((p) => areaIds.has(p.area_id));
  const projectIds = new Set([...current.projects, ...projects].map((p) => p.id));
  const candidates = missing(src.steps, current.steps).filter((s) => projectIds.has(s.project_id));
  // A sub-step needs a top-level parent step in the same project.
  const topProject = new Map([...current.steps, ...candidates].filter((s) => !s.parent_id).map((s) => [s.id, s.project_id]));
  const steps = candidates.filter((s) => !s.parent_id || topProject.get(s.parent_id) === s.project_id);

  const total = missing(src.areas, current.areas).length + missing(src.projects, current.projects).length + missing(src.steps, current.steps).length;
  return { add: { areas, projects, steps }, leftOut: total - areas.length - projects.length - steps.length, copy };
}
