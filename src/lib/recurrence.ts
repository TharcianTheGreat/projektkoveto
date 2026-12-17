import type { Project, Recurrence, Step } from '../types';
import { todayISO } from './status';

export const RECURRENCES: Recurrence[] = ['weekly', 'biweekly', 'monthly', 'yearly'];

export const RECURRENCE_LABEL: Record<Recurrence, string> = {
  weekly: 'Hetente',
  biweekly: 'Kéthetente',
  monthly: 'Havonta',
  yearly: 'Évente',
};

export const isRecurrence = (v: unknown): v is Recurrence => RECURRENCES.includes(v as Recurrence);

/** The day `k` periods after `iso` (YYYY-MM-DD). Months keep the day, or use the month's last day (Jan 31 → Feb 28). */
export function shiftDate(iso: string, rec: Recurrence, k: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  let t: Date;
  if (rec === 'weekly' || rec === 'biweekly') {
    t = new Date(Date.UTC(y, m - 1, d + k * (rec === 'weekly' ? 7 : 14)));
  } else {
    const months = k * (rec === 'monthly' ? 1 : 12);
    const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
    t = new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)));
  }
  return t.toISOString().slice(0, 10);
}

/**
 * The next round of a finished recurring project: the same project with all its steps unticked and
 * every deadline moved on by the same number of periods. If the work was finished late, the deadlines
 * jump far enough that the new project deadline is not in the past.
 */
export function nextRound(
  project: Project & { recurrence: Recurrence },
  steps: Step[],
  newId: () => string,
  now: string,
  today = todayISO(),
): { project: Project; steps: Step[] } {
  const rec = project.recurrence;
  const own = steps.filter((s) => s.project_id === project.id);
  // The day the periods are counted from: the project deadline, or else the latest step deadline.
  const ref = project.deadline ?? own.map((s) => s.deadline).filter((d): d is string => !!d).sort().pop() ?? null;
  let k = 1;
  if (ref) while (k < 1000 && shiftDate(ref, rec, k) < today) k++;
  const move = (d: string | null) => (d ? shiftDate(d, rec, k) : null);

  const next: Project = {
    id: newId(), area_id: project.area_id, title: project.title, description: project.description,
    deadline: move(project.deadline), status: 'active', created_at: now, deadline_set_at: project.deadline ? now : null,
    completed_at: null, archived_at: null, recurrence: rec, next_id: null,
  };
  const ids = new Map(own.map((s) => [s.id, newId()]));
  const copies: Step[] = own.map((s) => ({
    id: ids.get(s.id)!, project_id: next.id, parent_id: s.parent_id ? ids.get(s.parent_id) ?? null : null,
    title: s.title, label: s.label, description: s.description, deadline: move(s.deadline),
    done: false, completed_at: null, sort_order: s.sort_order, created_at: now, deadline_set_at: s.deadline ? now : null,
  }));
  return { project: next, steps: copies };
}
