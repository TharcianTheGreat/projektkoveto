import type { Data, Project, Status } from '../types';
import { STATUS_LABEL, STATUS_ORDER, projectStatus } from './status';

/** The choices of the status filter next to the search box. */
export type StatusFilter = 'all' | 'urgent' | 'progress' | 'notstarted' | 'done';

/** An active project together with its status (the colour of its card). */
export interface Listed {
  p: Project;
  st: Status;
}

export interface FilterOption {
  id: Exclude<StatusFilter, 'all'>;
  label: string;
  /** The card colours that belong to this choice. */
  statuses: Status[];
  /** Summary bar: „… · csak a {only}” */
  only: string;
  /** Empty list without search text. */
  emptyTitle: string;
  emptyHint: string;
  /** Empty list when the search has hits, but none with this status. */
  noneInSearch: string;
}

const NONE_IN_SEARCH = 'A keresésnek megfelelő projektek között nincs';

export const FILTER_OPTIONS: FilterOption[] = [
  {
    id: 'urgent', label: 'Sürgős és lejárt', statuses: ['overdue', 'warning'],
    only: 'csak a sürgős és lejárt projektek',
    emptyTitle: 'Nincs sürgős vagy lejárt projekted.',
    emptyHint: 'Egyik projekted határideje sem szorít.',
    noneInSearch: `${NONE_IN_SEARCH} sürgős vagy lejárt projekt.`,
  },
  {
    id: 'progress', label: STATUS_LABEL.progress, statuses: ['progress'],
    only: 'csak a folyamatban lévő projektek',
    emptyTitle: 'Nincs folyamatban lévő projekted.',
    emptyHint: 'Ide azok a projektek kerülnek, amelyekben már van kész lépés, és a határidejük nem szorít.',
    noneInSearch: `${NONE_IN_SEARCH} folyamatban lévő projekt.`,
  },
  {
    id: 'notstarted', label: STATUS_LABEL.notstarted, statuses: ['notstarted'],
    only: 'csak a még el nem kezdett projektek',
    emptyTitle: 'Nincs el nem kezdett projekted.',
    emptyHint: 'Ide azok a projektek kerülnek, amelyekben még nincs kész lépés, és a határidejük nem szorít.',
    noneInSearch: `${NONE_IN_SEARCH} el nem kezdett projekt.`,
  },
  {
    id: 'done', label: STATUS_LABEL.done, statuses: ['done'],
    only: 'csak a kész, még nem archivált projektek',
    emptyTitle: 'Nincs archiválásra váró kész projekted.',
    emptyHint: 'A már archivált projektjeidet az Archívumban találod.',
    noneInSearch: `${NONE_IN_SEARCH} archiválásra váró kész projekt.`,
  },
];

export const NO_SEARCH_HIT = 'Nincs a keresésnek megfelelő aktív projekt.';

export function filterOption(f: StatusFilter): FilterOption | null {
  return FILTER_OPTIONS.find((o) => o.id === f) ?? null;
}

/**
 * The active (not archived) projects with their statuses.
 * The drop-down numbers and the list both count through this, so they cannot disagree.
 */
export function activeWithStatus(data: Pick<Data, 'projects' | 'steps'>): Listed[] {
  return data.projects
    .filter((p) => p.status === 'active')
    .map((p) => ({ p, st: projectStatus(p, data.steps) }));
}

/** The search box's rule: the title contains the (trimmed) text, ignoring upper/lower case. */
export function matchesQuery(p: Project, q: string): boolean {
  return !q || p.title.toLowerCase().includes(q.toLowerCase());
}

export function inFilter(st: Status, f: StatusFilter): boolean {
  return f === 'all' || !!filterOption(f)?.statuses.includes(st);
}

/** Most urgent first: by status, then the nearest deadline (no deadline last), then by title. */
export function byUrgency(a: Listed, b: Listed): number {
  return (
    STATUS_ORDER[a.st] - STATUS_ORDER[b.st] ||
    (a.p.deadline ?? '9').localeCompare(b.p.deadline ?? '9') ||
    a.p.title.localeCompare(b.p.title, 'hu')
  );
}

export function countByFilter(list: Listed[]): Record<FilterOption['id'], number> {
  const counts = { urgent: 0, progress: 0, notstarted: 0, done: 0 };
  for (const x of list) for (const o of FILTER_OPTIONS) if (o.statuses.includes(x.st)) counts[o.id]++;
  return counts;
}

/** Title of the empty result. q is the trimmed search text, hitCount the number of search hits. */
export function noResultsTitle(f: StatusFilter, q: string, hitCount: number): string {
  const opt = filterOption(f);
  if (!opt || (q && !hitCount)) return NO_SEARCH_HIT;
  return q ? opt.noneInSearch : opt.emptyTitle;
}

/** What a screen reader hears after the list changes. */
export function resultsAnnouncement(n: number, f: StatusFilter, q: string, hitCount: number): string {
  if (!n) return noResultsTitle(f, q, hitCount);
  const opt = filterOption(f);
  return `${n} projekt látszik${opt ? `, ${opt.only}` : ''}${q ? `, keresés: „${q}”` : ''}.`;
}
