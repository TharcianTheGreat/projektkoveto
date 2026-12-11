import type { Data, Table } from '../types';
import type { ReminderSettings } from '../lib/reminders';

/** A failed request, with the HTTP status when there was a response (0 or undefined: no connection). */
export class BackendError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

export interface User {
  id: string;
  email: string;
  name: string;
}

export interface Backend {
  mode: 'demo' | 'supabase';
  getUser(): Promise<User | null>;
  onAuthChange(cb: (user: User | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  /** Returns true when the user must confirm their e-mail before signing in. */
  signUp(email: string, password: string, name: string): Promise<boolean>;
  resetPassword(email: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  signOut(): Promise<void>;
  load(): Promise<Data>;
  /** Adds complete new rows. */
  insert(table: Table, rows: object[]): Promise<void>;
  /** Changes the given fields of existing rows (matched by id). */
  update(table: Table, rows: ({ id: string } & Record<string, unknown>)[]): Promise<void>;
  remove(table: Table, ids: string[]): Promise<void>;
  /** The user's deadline-reminder settings (defaults when never saved). */
  getReminderSettings(): Promise<ReminderSettings>;
  saveReminderSettings(settings: ReminderSettings): Promise<void>;
  /** Sends a reminder e-mail right now; returns the address it went to. */
  sendTestReminder(): Promise<string>;
}

export const DEFAULT_AREAS: { name: string; icon: string; color: string }[] = [
  { name: 'Munka', icon: '', color: '#2d3a4f' },
  { name: 'Szolgálat', icon: '', color: '#3e5c3a' },
  { name: 'Edzés', icon: '', color: '#e2692c' },
  { name: 'Család', icon: '', color: '#f5c8b2' },
  { name: 'Oktatás', icon: '', color: '#d8a72a' },
  { name: 'Szabadidő', icon: '', color: '#c8dbbf' },
  { name: 'Tanulás', icon: '', color: '#fdf7ec' },
];

export function uid(): string {
  return crypto.randomUUID();
}
