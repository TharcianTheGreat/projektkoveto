import type { Project, Status, Step } from '../types';

export const WARNING_DAYS = 3;
export const WARNING_RATIO = 0.15;
const DAY = 86_400_000;

/** Most urgent first: the order of the tile dots, the area panel and the filtered list. */
export const STATUS_ORDER: Record<Status, number> = { overdue: 0, warning: 1, progress: 2, notstarted: 3, done: 4 };

export const STATUS_LABEL: Record<Status, string> = {
  done: 'Kész',
  overdue: 'Lejárt',
  warning: 'Sürgős',
  notstarted: 'Nincs elkezdve',
  progress: 'Folyamatban',
};

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The local calendar day (YYYY-MM-DD) of a saved moment such as completed_at (which is stored in UTC). */
export function localDay(timestamp: string): string {
  if (timestamp.length <= 10) return timestamp; // already a plain date
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return timestamp.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dayNumber(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}

/** Days from today to the deadline: 0 on the deadline day, negative once it has passed. */
export function daysLeft(deadline: string, today = todayISO()): number {
  return dayNumber(deadline) - dayNumber(today);
}

/**
 * startedAt: when the deadline was set (or, for older data, when the item was created).
 * The "15% of the time left" rule measures from then, so a deadline added later does not turn red at once.
 */
function urgency(deadline: string | null, startedAt: string, today: string): 'overdue' | 'warning' | null {
  if (!deadline) return null;
  const left = daysLeft(deadline, today);
  if (left < 0) return 'overdue';
  const total = dayNumber(deadline) - dayNumber(localDay(startedAt));
  if (left <= WARNING_DAYS || (total > 0 && left / total <= WARNING_RATIO)) return 'warning';
  return null;
}

export function childrenOf(steps: Step[], parentId: string): Step[] {
  return steps.filter((s) => s.parent_id === parentId).sort((a, b) => a.sort_order - b.sort_order);
}

export function topSteps(steps: Step[], projectId: string): Step[] {
  return steps
    .filter((s) => s.project_id === projectId && !s.parent_id)
    .sort((a, b) => a.sort_order - b.sort_order);
}

/** A step with sub-steps is done when all of its sub-steps are done. */
export function isStepDone(step: Step, steps: Step[]): boolean {
  const kids = childrenOf(steps, step.id);
  return kids.length ? kids.every((k) => k.done) : step.done;
}

export function projectProgress(projectId: string, steps: Step[]) {
  const top = topSteps(steps, projectId);
  const done = top.filter((s) => isStepDone(s, steps)).length;
  return { done, total: top.length, ratio: top.length ? done / top.length : 0 };
}

export function isProjectDone(projectId: string, steps: Step[]): boolean {
  const { done, total } = projectProgress(projectId, steps);
  return total > 0 && done === total;
}

export function projectStatus(project: Project, steps: Step[], today = todayISO()): Status {
  if (isProjectDone(project.id, steps)) return 'done';
  const u = urgency(project.deadline, project.deadline_set_at ?? project.created_at, today);
  if (u) return u;
  // Started = a step counts as done (with its sub-steps), or at least one sub-step is ticked.
  // (A step ticked earlier that got a new, unticked sub-step since then does not count.)
  const anyDone = steps.some((s) => s.project_id === project.id && (s.parent_id ? s.done : isStepDone(s, steps)));
  return anyDone ? 'progress' : 'notstarted';
}

/**
 * Colour of one step box. Done → green; overdue/urgent by its own deadline → black/red;
 * the current step (first unfinished) → yellow; later steps → grey.
 */
export function stepStatus(step: Step, steps: Step[], isCurrent: boolean, today = todayISO()): Status {
  if (isStepDone(step, steps)) return 'done';
  const u = urgency(step.deadline, step.deadline_set_at ?? step.created_at, today);
  if (u) return u;
  return isCurrent ? 'progress' : 'notstarted';
}

/** Latest completion time among the project's steps — used as the project's completion date. */
export function completionDate(projectId: string, steps: Step[]): string | null {
  const dates = steps
    .filter((s) => s.project_id === projectId && s.completed_at)
    .map((s) => s.completed_at as string)
    .sort();
  return dates.length ? dates[dates.length - 1] : null;
}

/** A date or a saved moment, written out in Hungarian (a moment by its local day). */
export function formatDate(iso: string | null): string {
  if (!iso) return '';
  const [y, m, d] = localDay(iso).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('hu-HU', { year: 'numeric', month: 'short', day: 'numeric' });
}

/** done: the item is finished, so "3 napja lejárt" would be misleading; only the date is shown. */
export function deadlineText(deadline: string | null, done = false): string {
  if (!deadline) return 'Nincs határidő';
  if (done) return formatDate(deadline);
  const left = daysLeft(deadline);
  if (left === -1) return `${formatDate(deadline)} · tegnap járt le`;
  if (left < 0) return `${formatDate(deadline)} · ${-left} napja lejárt`;
  if (left === 0) return `${formatDate(deadline)} · ma jár le`;
  if (left === 1) return `${formatDate(deadline)} · holnap`;
  return `${formatDate(deadline)} · még ${left} nap`;
}
