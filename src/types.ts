export interface Area {
  id: string;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
  /** Bubble position on the board, as a 0–1 fraction of its width/height (null = automatic). */
  pos_x: number | null;
  pos_y: number | null;
  created_at: string;
}

/** How often a project repeats: when all its steps are done, its next round is created. */
export type Recurrence = 'weekly' | 'biweekly' | 'monthly' | 'yearly';

export interface Project {
  id: string;
  area_id: string;
  title: string;
  description: string;
  /** YYYY-MM-DD */
  deadline: string | null;
  status: 'active' | 'archived';
  created_at: string;
  /** When the deadline was last set (null for older data: then created_at counts). */
  deadline_set_at?: string | null;
  completed_at: string | null;
  archived_at: string | null;
  /** Repeats this often (null/missing: does not repeat). */
  recurrence?: Recurrence | null;
  /** The next round, once it was created (so it is created only once). */
  next_id?: string | null;
}

export interface Step {
  id: string;
  project_id: string;
  parent_id: string | null;
  title: string;
  /** Short text shown in the step box; the title is shown when empty. */
  label: string;
  description: string;
  /** YYYY-MM-DD */
  deadline: string | null;
  done: boolean;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  /** When the deadline was last set (null for older data: then created_at counts). */
  deadline_set_at?: string | null;
}

export interface Data {
  areas: Area[];
  projects: Project[];
  steps: Step[];
}

export type Table = 'areas' | 'projects' | 'steps';

export type Status = 'done' | 'overdue' | 'warning' | 'notstarted' | 'progress';
