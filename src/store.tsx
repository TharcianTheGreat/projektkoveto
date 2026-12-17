import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { normalizeAreaColor } from './lib/palette';
import { readCache, writeCache } from './lib/localCache';
import { backend } from './data';
import { uid, type User } from './data/backend';
import { childrenOf, completionDate, formatDate, isProjectDone, topSteps } from './lib/status';
import { nextRound } from './lib/recurrence';
import type { Area, Data, Project, Recurrence, Step, Table } from './types';

type Patch = { id: string } & Record<string, unknown>;
type Ops = { insert?: [Table, object[]][]; update?: [Table, Patch[]][]; remove?: [Table, string[]][] };

/** Runs one change against the backend. Every step is safe to repeat, so a failed change can be retried as a whole. */
async function runOps(ops: Ops) {
  for (const [t, ids] of ops.remove ?? []) await backend.remove(t, ids);
  for (const [t, rows] of ops.insert ?? []) await backend.insert(t, rows);
  for (const [t, rows] of ops.update ?? []) await backend.update(t, rows);
}

/** True when the request failed because there is no connection (not because the server refused it). */
function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if ((e as { status?: number }).status === 0) return true;
  const msg = e instanceof Error ? e.message : String(e);
  return /failed to fetch|load failed|networkerror|network request failed|fetch failed|network connection was lost|internet connection appears to be offline/i.test(msg);
}

/**
 * Why a save failed: no connection, a passing server problem (worth retrying),
 * or a real refusal (the change itself can never be saved).
 */
function failureKind(e: unknown): 'offline' | 'retry' | 'refused' {
  if (isNetworkError(e)) return 'offline';
  const status = (e as { status?: number }).status;
  // 401: the login is being renewed; 408/429: timeout or too many requests; 5xx: server trouble.
  if (status === 401 || status === 408 || status === 429 || (status !== undefined && status >= 500)) return 'retry';
  return 'refused';
}

const EMPTY: Data = { areas: [], projects: [], steps: [] };

/** The last deletion, kept for a short while so it can be undone. */
export interface Deleted {
  id: number;
  label: string;
  rows: Data;
}
const UNDO_MS = 10_000;

/** Insert operations for whole rows, in an order the database accepts (parents first). */
function insertOps(rows: Data): Ops {
  const steps = [...rows.steps].sort((a, b) => Number(!!a.parent_id) - Number(!!b.parent_id));
  const insert: [Table, object[]][] = [];
  if (rows.areas.length) insert.push(['areas', rows.areas]);
  if (rows.projects.length) insert.push(['projects', rows.projects]);
  if (steps.length) insert.push(['steps', steps]);
  return { insert };
}

export interface NewStep {
  title: string;
  deadline: string | null;
}

// The demo already keeps everything in this browser; only the online version needs a local copy.
const USE_CACHE = backend.mode === 'supabase';

function useStoreValue(user: User) {
  const [cached] = useState(() => (USE_CACHE ? readCache<Ops>(user.id) : null));
  const [data, setData] = useState<Data>(() => cached?.data ?? EMPTY);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<string | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  // ---- Saving: changes are applied on screen at once, then saved strictly one after another ----
  const queue = useRef<Ops[]>(cached?.queue ?? []);
  const saving = useRef(false);
  const editSeq = useRef(0); // bumps on every local change, so a load started earlier can't overwrite it
  const wantRefresh = useRef(false);
  const lastLoad = useRef(0);
  const [pending, setPending] = useState(() => cached?.queue.length ?? 0);
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);

  const reload = useCallback(async () => {
    const seq = editSeq.current;
    lastLoad.current = Date.now();
    try {
      const d = await backend.load();
      // A local change happened meanwhile: this snapshot is stale, try again once saving is done.
      if (seq !== editSeq.current || queue.current.length || saving.current) {
        wantRefresh.current = true;
        return;
      }
      // Older rows may lack the newer fields.
      d.areas = d.areas.map((a) => ({ ...a, color: normalizeAreaColor(a.color), pos_x: a.pos_x ?? null, pos_y: a.pos_y ?? null }));
      d.steps = d.steps.map((s) => ({ ...s, label: s.label ?? '' }));
      setData(d);
      setError(null);
      setOffline(false);
    } catch (e) {
      if (isNetworkError(e)) setOffline(true);
      else setError(`Nem sikerült betölteni az adatokat: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  // Retrying after a failed save: 5 s, 10 s, 20 s … at most a minute apart.
  const retryTimer = useRef<number | undefined>(undefined);
  const retryDelay = useRef(0);
  const flushRef = useRef<() => void>(() => {});
  const scheduleRetry = () => {
    if (retryTimer.current !== undefined) return;
    retryDelay.current = Math.min(60_000, retryDelay.current ? retryDelay.current * 2 : 5_000);
    retryTimer.current = window.setTimeout(() => {
      retryTimer.current = undefined;
      flushRef.current();
    }, retryDelay.current);
  };
  useEffect(() => () => window.clearTimeout(retryTimer.current), []);

  const flush = useCallback(async () => {
    if (saving.current) return;
    saving.current = true;
    let refused = 0;
    let lastReason = '';
    try {
      while (queue.current.length) {
        try {
          await runOps(queue.current[0]);
          queue.current.shift();
          setPending(queue.current.length);
          setOffline(false);
          retryDelay.current = 0;
        } catch (e) {
          const kind = failureKind(e);
          if (kind !== 'refused') {
            // Keep everything queued and try again a bit later (and at once when the connection is back).
            if (kind === 'offline') setOffline(true);
            scheduleRetry();
            return;
          }
          // The server refused this one change: drop only this one, keep saving the others.
          queue.current.shift();
          setPending(queue.current.length);
          refused++;
          lastReason = (e as Error).message;
          wantRefresh.current = true;
        }
      }
    } finally {
      saving.current = false;
    }
    if (wantRefresh.current && !queue.current.length) {
      wantRefresh.current = false;
      await reload();
    }
    // Shown after the reload, which would otherwise clear it.
    if (refused)
      setError(
        `${refused === 1 ? 'Egy változtatást' : `${refused} változtatást`} a szerver nem fogadott el, ezért nem lett elmentve ` +
          `(${lastReason}). A többi változtatásod elmentődött; a képernyő most a mentett állapotot mutatja.`,
      );
  }, [reload]);
  flushRef.current = flush;

  /** Applies a change locally right away, then queues it for saving. */
  const commit = useCallback(
    (next: Data, ops: Ops) => {
      editSeq.current++;
      setData(next);
      queue.current.push(ops);
      setPending(queue.current.length);
      flush();
    },
    [flush],
  );

  /** Fetches the latest data (e.g. changes made on another device), unless local changes are still being saved. */
  const refresh = useCallback(() => {
    if (queue.current.length || saving.current) {
      wantRefresh.current = true;
      // A save that failed earlier is tried again now (the browser may not report a lost connection).
      if (!saving.current) flush();
      return;
    }
    if (Date.now() - lastLoad.current < 3000) return;
    reload();
  }, [reload, flush]);

  useEffect(() => {
    if (queue.current.length) {
      // Changes left unsaved last time (e.g. the app was closed offline): save them first, then load,
      // so the loaded data already contains them.
      wantRefresh.current = true;
      flush();
    } else reload();
  }, [user.id, reload, flush]);

  // Keep this device's copy up to date, including changes still waiting to be saved.
  useEffect(() => {
    if (USE_CACHE && !loading) writeCache(user.id, { data, queue: queue.current });
  }, [user.id, data, pending, loading]);

  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    const onOnline = () => {
      setOffline(false);
      if (queue.current.length) flush();
      else refresh();
    };
    const onOffline = () => setOffline(true);
    const onLeave = (e: BeforeUnloadEvent) => {
      if (queue.current.length) e.preventDefault();
    };
    const timer = window.setInterval(() => document.visibilityState === 'visible' && refresh(), 60_000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeunload', onLeave);
    };
  }, [refresh, flush]);

  const now = () => new Date().toISOString();
  /** Records when a deadline is set or changed: the urgency rule counts the time from then. */
  const withDeadlineTime = <T extends { deadline: string | null }>(current: T | undefined, patch: Partial<T>): Partial<T> =>
    'deadline' in patch && patch.deadline && patch.deadline !== current?.deadline ? { ...patch, deadline_set_at: now() } : patch;

  // ---------- Undoing a deletion ----------
  const [deleted, setDeleted] = useState<Deleted | null>(null);
  const undoSeq = useRef(0);
  const remember = (label: string, rows: Partial<Data>) =>
    setDeleted({ id: ++undoSeq.current, label, rows: { ...EMPTY, ...rows } });

  useEffect(() => {
    if (!deleted) return;
    const t = window.setTimeout(() => setDeleted((cur) => (cur?.id === deleted.id ? null : cur)), UNDO_MS);
    return () => window.clearTimeout(t);
  }, [deleted]);

  // ---------- Short notices (e.g. "the next round was created") ----------
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  const noticeSeq = useRef(0);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice((cur) => (cur?.id === notice.id ? null : cur)), 8000);
    return () => window.clearTimeout(t);
  }, [notice]);

  /**
   * Adds the next round of a finished recurring project to a change that is about to be saved.
   * Only once per project (next_id remembers it): unticking and ticking again, or a deleted next round,
   * does not create another one.
   */
  const withNextRound = (projectId: string, next: Data, ops: Ops): [Data, Ops] => {
    const p = next.projects.find((x) => x.id === projectId);
    if (!p || !p.recurrence || p.next_id || !isProjectDone(p.id, next.steps)) return [next, ops];
    const round = nextRound(p as Project & { recurrence: Recurrence }, next.steps, uid, now());
    const kids = [...round.steps].sort((a, b) => Number(!!a.parent_id) - Number(!!b.parent_id));
    setNotice({
      id: ++noticeSeq.current,
      text: `↻ Létrejött a(z) „${p.title}” következő köre${round.project.deadline ? ` (határidő: ${formatDate(round.project.deadline)})` : ''}.`,
    });
    return [
      {
        ...next,
        projects: [...next.projects.map((x) => (x.id === p.id ? { ...x, next_id: round.project.id } : x)), round.project],
        steps: [...next.steps, ...round.steps],
      },
      {
        ...ops,
        insert: [...(ops.insert ?? []), ['projects', [round.project]], ['steps', kids]],
        update: [...(ops.update ?? []), ['projects', [{ id: p.id, next_id: round.project.id }]]],
      },
    ];
  };

  /** Adds whole rows back (only those that are not there already). */
  const addRows = (rows: Data) => {
    const d = dataRef.current;
    const has = (list: { id: string }[]) => {
      const ids = new Set(list.map((r) => r.id));
      return (r: { id: string }) => !ids.has(r.id);
    };
    const add: Data = {
      areas: rows.areas.filter(has(d.areas)),
      projects: rows.projects.filter(has(d.projects)),
      steps: rows.steps.filter(has(d.steps)),
    };
    if (!add.areas.length && !add.projects.length && !add.steps.length) return add;
    commit(
      { areas: [...d.areas, ...add.areas], projects: [...d.projects, ...add.projects], steps: [...d.steps, ...add.steps] },
      insertOps(add),
    );
    return add;
  };

  const undoDelete = () => {
    if (!deleted) return;
    addRows(deleted.rows);
    setDeleted(null);
  };

  // ---------- Areas ----------
  const addArea = (a: Pick<Area, 'name' | 'icon' | 'color'>) => {
    const d = dataRef.current;
    const area: Area = { ...a, pos_x: null, pos_y: null, id: uid(), sort_order: Math.max(-1, ...d.areas.map((x) => x.sort_order)) + 1, created_at: now() };
    commit({ ...d, areas: [...d.areas, area] }, { insert: [['areas', [area]]] });
  };

  const updateArea = (id: string, patch: Partial<Area>) => {
    const d = dataRef.current;
    const areas = d.areas.map((a) => (a.id === id ? { ...a, ...patch } : a));
    commit({ ...d, areas }, { update: [['areas', [{ id, ...patch }]]] });
  };

  const deleteArea = (id: string): string | null => {
    const d = dataRef.current;
    if (d.projects.some((p) => p.area_id === id)) return 'A területet csak akkor lehet törölni, ha nincs alatta projekt (az archívumban sem).';
    const area = d.areas.find((a) => a.id === id);
    if (area) remember(`„${area.name}” terület törölve`, { areas: [area] });
    commit({ ...d, areas: d.areas.filter((a) => a.id !== id) }, { remove: [['areas', [id]]] });
    return null;
  };

  const moveArea = (id: string, dir: -1 | 1) => {
    const d = dataRef.current;
    const sorted = [...d.areas].sort((a, b) => a.sort_order - b.sort_order);
    const i = sorted.findIndex((a) => a.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= sorted.length) return;
    [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
    const areas = sorted.map((a, k) => ({ ...a, sort_order: k }));
    commit({ ...d, areas }, { update: [['areas', areas.map((a) => ({ id: a.id, sort_order: a.sort_order }))]] });
  };

  // ---------- Projects ----------
  const createProject = (
    { recurrence, ...p }: Pick<Project, 'area_id' | 'title' | 'description' | 'deadline' | 'recurrence'>,
    newSteps: NewStep[],
  ): string => {
    const d = dataRef.current;
    const created = now();
    const project: Project = { ...p, id: uid(), status: 'active', created_at: created, completed_at: null, archived_at: null };
    // Only sent when set, so a database without the newer column still accepts ordinary projects.
    if (recurrence) project.recurrence = recurrence;
    const steps: Step[] = newSteps.map((s, i) => ({
      id: uid(), project_id: project.id, parent_id: null, title: s.title, label: '', description: '', deadline: s.deadline,
      done: false, completed_at: null, sort_order: i, created_at: created,
    }));
    commit(
      { ...d, projects: [...d.projects, project], steps: [...d.steps, ...steps] },
      { insert: [['projects', [project]], ['steps', steps]] },
    );
    return project.id;
  };

  const updateProject = (id: string, input: Partial<Project>) => {
    const d = dataRef.current;
    const patch = withDeadlineTime(d.projects.find((p) => p.id === id), input);
    const projects = d.projects.map((p) => (p.id === id ? { ...p, ...patch } : p));
    // Making a finished project recurring starts its next round at once.
    commit(...withNextRound(id, { ...d, projects }, { update: [['projects', [{ id, ...patch }]]] }));
  };

  const deleteProject = (id: string) => {
    const d = dataRef.current;
    const project = d.projects.find((p) => p.id === id);
    if (project) remember(`„${project.title}” projekt törölve`, { projects: [project], steps: d.steps.filter((s) => s.project_id === id) });
    commit(
      { ...d, projects: d.projects.filter((p) => p.id !== id), steps: d.steps.filter((s) => s.project_id !== id) },
      { remove: [['projects', [id]]] },
    );
  };

  const archiveProject = (id: string): string | null => {
    const d = dataRef.current;
    if (!isProjectDone(id, d.steps)) return 'Csak kész projektet lehet archiválni.';
    // (A recurring project's next round already exists by now: it is made when the project gets done.)
    updateProject(id, { status: 'archived', archived_at: now(), completed_at: completionDate(id, d.steps) ?? now() });
    return null;
  };

  const restoreProject = (id: string) => updateProject(id, { status: 'active', archived_at: null });

  // ---------- Steps ----------
  const addStep = (projectId: string, parentId: string | null, title: string, deadline: string | null = null) => {
    const d = dataRef.current;
    const siblings = parentId ? childrenOf(d.steps, parentId) : topSteps(d.steps, projectId);
    const step: Step = {
      id: uid(), project_id: projectId, parent_id: parentId, title, label: '', description: '', deadline, done: false,
      completed_at: null, sort_order: Math.max(-1, ...siblings.map((s) => s.sort_order)) + 1, created_at: now(),
    };
    commit({ ...d, steps: [...d.steps, step] }, { insert: [['steps', [step]]] });
  };

  const updateStep = (id: string, input: Partial<Step>) => {
    const d = dataRef.current;
    const patch = withDeadlineTime(d.steps.find((s) => s.id === id), input);
    const changed: Patch[] = [];
    const full = { ...patch };
    if ('done' in patch) full.completed_at = patch.done ? now() : null;
    let steps = d.steps.map((s) => (s.id === id ? { ...s, ...full } : s));
    changed.push({ id, ...full });
    // Ticking a step that has sub-steps ticks (or unticks) all of them.
    if ('done' in patch) {
      steps = steps.map((s) => {
        if (s.parent_id === id && s.done !== patch.done) {
          const upd = { done: !!patch.done, completed_at: full.completed_at ?? null };
          changed.push({ id: s.id, ...upd });
          return { ...s, ...upd };
        }
        return s;
      });
    }
    const step = d.steps.find((s) => s.id === id);
    const finished = !!step && 'done' in patch && !isProjectDone(step.project_id, d.steps) && isProjectDone(step.project_id, steps);
    const ops: Ops = { update: [['steps', changed]] };
    if (finished) commit(...withNextRound(step.project_id, { ...d, steps }, ops));
    else commit({ ...d, steps }, ops);
  };

  const deleteStep = (id: string): string | null => {
    const d = dataRef.current;
    const step = d.steps.find((s) => s.id === id);
    if (!step) return null;
    if (!step.parent_id && topSteps(d.steps, step.project_id).length <= 1) return 'Egy projektnek legalább egy lépése kell legyen.';
    remember(`„${step.title}” ${step.parent_id ? 'allépés' : 'lépés'} törölve`, { steps: d.steps.filter((s) => s.id === id || s.parent_id === id) });
    const steps = d.steps.filter((s) => s.id !== id && s.parent_id !== id);
    // Deleting the last unfinished step finishes the project too.
    const finished = !isProjectDone(step.project_id, d.steps) && isProjectDone(step.project_id, steps);
    const ops: Ops = { remove: [['steps', [id]]] };
    if (finished) commit(...withNextRound(step.project_id, { ...d, steps }, ops));
    else commit({ ...d, steps }, ops);
    return null;
  };

  /** Saves a new order for sibling steps (same project and parent), e.g. after drag and drop. */
  const reorderSteps = (orderedIds: string[]) => {
    const d = dataRef.current;
    const order = new Map(orderedIds.map((id, k) => [id, k]));
    const changed = d.steps.filter((s) => order.has(s.id) && s.sort_order !== order.get(s.id));
    if (!changed.length) return;
    const steps = d.steps.map((s) => (order.has(s.id) ? { ...s, sort_order: order.get(s.id)! } : s));
    commit({ ...d, steps }, { update: [['steps', changed.map((s) => ({ id: s.id, sort_order: order.get(s.id)! }))]] });
  };

  const moveStep = (id: string, dir: -1 | 1) => {
    const d = dataRef.current;
    const step = d.steps.find((s) => s.id === id);
    if (!step) return;
    const ids = (step.parent_id ? childrenOf(d.steps, step.parent_id) : topSteps(d.steps, step.project_id)).map((s) => s.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    reorderSteps(ids);
  };

  const sortedAreas = useMemo(() => [...data.areas].sort((a, b) => a.sort_order - b.sort_order), [data.areas]);

  return {
    user, data, areas: sortedAreas, loading, error, clearError: () => setError(null), pending, offline,
    deleted, undoDelete, dismissUndo: () => setDeleted(null), addRows,
    notice, dismissNotice: () => setNotice(null),
    addArea, updateArea, deleteArea, moveArea,
    createProject, updateProject, deleteProject, archiveProject, restoreProject,
    addStep, updateStep, deleteStep, moveStep, reorderSteps,
  };
}

export type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ user, children }: { user: User; children: ReactNode }) {
  const value = useStoreValue(user);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
