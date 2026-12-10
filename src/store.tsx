import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { normalizeAreaColor } from './lib/palette';
import { backend } from './data';
import { uid, type User } from './data/backend';
import { childrenOf, completionDate, isProjectDone, topSteps } from './lib/status';
import type { Area, Data, Project, Step, Table } from './types';

type Patch = { id: string } & Record<string, unknown>;

const EMPTY: Data = { areas: [], projects: [], steps: [] };

export interface NewStep {
  title: string;
  deadline: string | null;
}

function useStoreValue(user: User) {
  const [data, setData] = useState<Data>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  const reload = useCallback(async () => {
    try {
      const d = await backend.load();
      // Older rows may lack the newer fields.
      d.areas = d.areas.map((a) => ({ ...a, color: normalizeAreaColor(a.color), pos_x: a.pos_x ?? null, pos_y: a.pos_y ?? null }));
      d.steps = d.steps.map((s) => ({ ...s, label: s.label ?? '' }));
      setData(d);
      setError(null);
    } catch (e) {
      setError(`Nem sikerült betölteni az adatokat: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    reload();
  }, [user.id, reload]);

  /** Applies a change locally right away, then saves it; on failure shows the error and reloads. */
  const commit = useCallback(
    (next: Data, ops: { insert?: [Table, object[]][]; update?: [Table, Patch[]][]; remove?: [Table, string[]][] }) => {
      setData(next);
      (async () => {
        try {
          for (const [t, ids] of ops.remove ?? []) await backend.remove(t, ids);
          for (const [t, rows] of ops.insert ?? []) await backend.insert(t, rows);
          for (const [t, rows] of ops.update ?? []) await backend.update(t, rows);
        } catch (e) {
          setError(`Mentési hiba: ${(e as Error).message}`);
          reload();
        }
      })();
    },
    [reload],
  );

  const now = () => new Date().toISOString();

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
  const createProject = (p: Pick<Project, 'area_id' | 'title' | 'description' | 'deadline'>, newSteps: NewStep[]): string => {
    const d = dataRef.current;
    const created = now();
    const project: Project = { ...p, id: uid(), status: 'active', created_at: created, completed_at: null, archived_at: null };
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

  const updateProject = (id: string, patch: Partial<Project>) => {
    const d = dataRef.current;
    const projects = d.projects.map((p) => (p.id === id ? { ...p, ...patch } : p));
    commit({ ...d, projects }, { update: [['projects', [{ id, ...patch }]]] });
  };

  const deleteProject = (id: string) => {
    const d = dataRef.current;
    commit(
      { ...d, projects: d.projects.filter((p) => p.id !== id), steps: d.steps.filter((s) => s.project_id !== id) },
      { remove: [['projects', [id]]] },
    );
  };

  const archiveProject = (id: string): string | null => {
    const d = dataRef.current;
    if (!isProjectDone(id, d.steps)) return 'Csak kész projektet lehet archiválni.';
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

  const updateStep = (id: string, patch: Partial<Step>) => {
    const d = dataRef.current;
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
    commit({ ...d, steps }, { update: [['steps', changed]] });
  };

  const deleteStep = (id: string): string | null => {
    const d = dataRef.current;
    const step = d.steps.find((s) => s.id === id);
    if (!step) return null;
    if (!step.parent_id && topSteps(d.steps, step.project_id).length <= 1) return 'Egy projektnek legalább egy lépése kell legyen.';
    commit({ ...d, steps: d.steps.filter((s) => s.id !== id && s.parent_id !== id) }, { remove: [['steps', [id]]] });
    return null;
  };

  const moveStep = (id: string, dir: -1 | 1) => {
    const d = dataRef.current;
    const step = d.steps.find((s) => s.id === id);
    if (!step) return;
    const sibs = step.parent_id ? childrenOf(d.steps, step.parent_id) : topSteps(d.steps, step.project_id);
    const i = sibs.findIndex((s) => s.id === id);
    const j = i + dir;
    if (j < 0 || j >= sibs.length) return;
    [sibs[i], sibs[j]] = [sibs[j], sibs[i]];
    const order = new Map(sibs.map((s, k) => [s.id, k]));
    const steps = d.steps.map((s) => (order.has(s.id) ? { ...s, sort_order: order.get(s.id)! } : s));
    commit({ ...d, steps }, { update: [['steps', sibs.map((s, k) => ({ id: s.id, sort_order: k }))]] });
  };

  const sortedAreas = useMemo(() => [...data.areas].sort((a, b) => a.sort_order - b.sort_order), [data.areas]);

  return {
    user, data, areas: sortedAreas, loading, error, clearError: () => setError(null),
    addArea, updateArea, deleteArea, moveArea,
    createProject, updateProject, deleteProject, archiveProject, restoreProject,
    addStep, updateStep, deleteStep, moveStep,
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
