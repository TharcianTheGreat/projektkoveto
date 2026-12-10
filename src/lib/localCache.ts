import type { Data } from '../types';

/**
 * A copy of the user's data and not-yet-saved changes on this device,
 * so the installed app opens (and keeps working) without internet.
 */
export interface LocalCache<Q> {
  data: Data;
  queue: Q[];
}

const PREFIX = 'projektkoveto-cache-';

export function readCache<Q>(userId: string): LocalCache<Q> | null {
  try {
    const raw = localStorage.getItem(PREFIX + userId);
    return raw ? (JSON.parse(raw) as LocalCache<Q>) : null;
  } catch {
    return null;
  }
}

export function writeCache<Q>(userId: string, cache: LocalCache<Q>) {
  try {
    localStorage.setItem(PREFIX + userId, JSON.stringify(cache));
  } catch {
    /* storage full or blocked: the app still works, just not offline */
  }
}

/** Removes every cached copy from this device (on sign-out). */
export function clearCaches() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
