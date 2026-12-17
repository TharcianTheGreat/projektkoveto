// Határidő-emlékeztető: mi kerüljön a napi összefoglalóba.
// Ezt a fájlt az alkalmazás (előnézet) és a Supabase szerveren futó e-mail küldő is használja,
// ezért nem importál semmit: csak egyszerű adatokkal dolgozik.

export interface ReminderSettings {
  email_enabled: boolean;
  /** Ennyi nappal a határidő előtt kerül be egy tétel (0 = csak a határidő napján). */
  days_before: number;
  /** A lépések saját határidejét is figyelje-e. */
  include_steps: boolean;
  /** Időzóna, amely szerint a „ma” számít, pl. Europe/Budapest. */
  time_zone: string;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  email_enabled: false,
  days_before: 3,
  include_steps: true,
  time_zone: 'Europe/Budapest',
};

export interface AreaLike { id: string; name: string }
export interface ProjectLike { id: string; area_id: string; title: string; deadline: string | null; status: string }
export interface StepLike { id: string; project_id: string; parent_id: string | null; title: string; deadline: string | null; done: boolean }

export interface ReminderItem {
  kind: 'project' | 'step';
  title: string;
  /** A lépés projektje (projektnél üres). */
  project: string;
  area: string;
  deadline: string;
  /** Hány nap van hátra: 0 = ma, negatív = ennyi napja lejárt. */
  daysLeft: number;
}

export interface ReminderDigest {
  overdue: ReminderItem[];
  dueSoon: ReminderItem[];
}

const DAY = 86_400_000;

function dayNumber(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}

/** A mai nap (ÉÉÉÉ-HH-NN) a megadott időzónában. */
export function todayIn(timeZone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** A lépés kész, ha be van jelölve, vagy ha minden allépése kész. */
function stepDone(step: StepLike, steps: StepLike[]): boolean {
  const kids = steps.filter((s) => s.parent_id === step.id);
  return kids.length ? kids.every((k) => k.done) : step.done;
}

/**
 * Összegyűjti a lejárt és a hamarosan (days_before napon belül) lejáró, még nem kész
 * projekteket és lépéseket. Archivált és már kész projekt nem kerül bele.
 */
export function buildDigest(
  data: { areas: AreaLike[]; projects: ProjectLike[]; steps: StepLike[] },
  settings: Pick<ReminderSettings, 'days_before' | 'include_steps'>,
  today: string,
): ReminderDigest {
  const digest: ReminderDigest = { overdue: [], dueSoon: [] };
  const areaName = new Map(data.areas.map((a) => [a.id, a.name]));
  const put = (item: ReminderItem) => {
    if (item.daysLeft < 0) digest.overdue.push(item);
    else if (item.daysLeft <= settings.days_before) digest.dueSoon.push(item);
  };

  for (const p of data.projects) {
    if (p.status !== 'active') continue;
    const top = data.steps.filter((s) => s.project_id === p.id && !s.parent_id);
    if (top.length && top.every((s) => stepDone(s, data.steps))) continue;
    const area = areaName.get(p.area_id) ?? '';
    if (p.deadline) {
      put({ kind: 'project', title: p.title, project: '', area, deadline: p.deadline, daysLeft: dayNumber(p.deadline) - dayNumber(today) });
    }
    if (!settings.include_steps) continue;
    for (const s of data.steps) {
      if (s.project_id !== p.id || !s.deadline || stepDone(s, data.steps)) continue;
      put({ kind: 'step', title: s.title, project: p.title, area, deadline: s.deadline, daysLeft: dayNumber(s.deadline) - dayNumber(today) });
    }
  }
  const byDate = (a: ReminderItem, b: ReminderItem) => a.daysLeft - b.daysLeft || a.title.localeCompare(b.title, 'hu');
  digest.overdue.sort(byDate);
  digest.dueSoon.sort(byDate);
  return digest;
}

export function digestCount(d: ReminderDigest): number {
  return d.overdue.length + d.dueSoon.length;
}

export function whenText(daysLeft: number): string {
  if (daysLeft === -1) return 'tegnap járt le';
  if (daysLeft < 0) return `${-daysLeft} napja lejárt`;
  if (daysLeft === 0) return 'ma jár le';
  if (daysLeft === 1) return 'holnap jár le';
  return `${daysLeft} nap múlva jár le`;
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];
  return `${y}. ${months[m - 1]} ${d}.`;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Az e-mail tárgya, szövege és HTML változata. */
export function renderDigestEmail(d: ReminderDigest, name: string, appUrl: string) {
  const n = digestCount(d);
  const parts = [
    d.overdue.length ? `${d.overdue.length} lejárt` : '',
    d.dueSoon.length ? `${d.dueSoon.length} közelgő` : '',
  ].filter(Boolean);
  const subject = `Projektkövető: ${parts.join(' és ') || n} határidő`;

  const line = (i: ReminderItem) =>
    `${i.kind === 'step' ? `${i.project} › ${i.title}` : i.title} (${i.area}) – ${formatDate(i.deadline)}, ${whenText(i.daysLeft)}`;
  const textParts = [`Szia ${name}!`, ''];
  if (d.overdue.length) textParts.push('LEJÁRT:', ...d.overdue.map((i) => `• ${line(i)}`), '');
  if (d.dueSoon.length) textParts.push('HAMAROSAN LEJÁR:', ...d.dueSoon.map((i) => `• ${line(i)}`), '');
  if (appUrl) textParts.push(`Megnyitás: ${appUrl}`, '');
  textParts.push('Az emlékeztetőt az alkalmazás Beállítások oldalán kapcsolhatod ki.');

  const row = (i: ReminderItem, color: string) => `
    <tr><td style="padding:10px 12px;border-bottom:1px solid #e6dcc8">
      <div style="font-weight:600;color:#2d3a4f">${i.kind === 'step' ? `${esc(i.project)} › ${esc(i.title)}` : esc(i.title)}</div>
      <div style="font-size:13px;color:#7a7266">${esc(i.area)} · ${formatDate(i.deadline)} · <b style="color:${color}">${whenText(i.daysLeft)}</b></div>
    </td></tr>`;
  const section = (title: string, items: ReminderItem[], color: string) => items.length ? `
    <h2 style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:${color};margin:22px 0 6px">${title}</h2>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#fbf6ec;border-radius:12px">${items.map((i) => row(i, color)).join('')}</table>` : '';

  const html = `<!doctype html><html lang="hu"><body style="margin:0;background:#efe5d3;font-family:Helvetica,Arial,sans-serif">
  <div style="max-width:560px;margin:0 auto;padding:28px 20px">
    <div style="font-size:22px;font-weight:700;color:#2d3a4f">Szia ${esc(name)}!</div>
    <p style="color:#5d564c;margin:6px 0 0">Ezekre a határidőkre érdemes ma figyelni:</p>
    ${section('Lejárt', d.overdue, '#1f2733')}
    ${section('Hamarosan lejár', d.dueSoon, '#c2410c')}
    ${appUrl ? `<p style="margin:26px 0"><a href="${esc(appUrl)}" style="background:#e2692c;color:#fff;text-decoration:none;padding:11px 20px;border-radius:999px;font-weight:600">Projektkövető megnyitása</a></p>` : '<div style="height:20px"></div>'}
    <p style="font-size:12px;color:#8a8275">Az emlékeztetőt az alkalmazás Beállítások oldalán kapcsolhatod ki.</p>
  </div></body></html>`;

  return { subject, text: textParts.join('\n'), html };
}
