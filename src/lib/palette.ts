import type { CSSProperties } from 'react';

/** Earthy palette for area tiles (navy, orange, sage, mustard, peach, forest, cream, dusty blue). */
export const AREA_PALETTE = ['#2d3a4f', '#e2692c', '#c8dbbf', '#d8a72a', '#f5c8b2', '#3e5c3a', '#fdf7ec', '#9fb6cb'];

/** Colours from the earlier neon design, mapped onto the new palette. */
const LEGACY: Record<string, string> = {
  '#a78bfa': '#2d3a4f', '#60a5fa': '#3e5c3a', '#f472b6': '#e2692c', '#fbbf24': '#f5c8b2',
  '#34d399': '#d8a72a', '#fb923c': '#c8dbbf', '#22d3ee': '#fdf7ec', '#f87171': '#9fb6cb',
};

export function normalizeAreaColor(c: string): string {
  return LEGACY[c.toLowerCase()] ?? c;
}

const INK = '#232a36';
const CREAM = '#fbf3e4';

function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  const lin = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/** Readable text colour for a given background: whichever of dark ink and cream contrasts more with it. */
export function inkFor(bg: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(bg.trim());
  if (!m) return INK;
  const L = luminance(m[1]);
  const contrast = (other: number) => (Math.max(L, other) + 0.05) / (Math.min(L, other) + 0.05);
  return contrast(luminance(INK)) >= contrast(luminance(CREAM)) ? INK : CREAM;
}

/** CSS variables for anything drawn in an area's colour. */
export function areaStyle(a: { color: string }): CSSProperties {
  return { '--area': a.color, '--area-ink': inkFor(a.color) } as CSSProperties;
}
