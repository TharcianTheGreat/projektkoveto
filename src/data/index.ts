import type { Backend } from './backend';
import { demoBackend } from './demoBackend';
import { createSupabaseBackend } from './supabaseBackend';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Without Supabase settings the app runs in demo mode, storing data only in this browser. */
export const backend: Backend = url && key ? createSupabaseBackend(url, key) : demoBackend;
