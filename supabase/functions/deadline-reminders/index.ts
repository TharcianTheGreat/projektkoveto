// Supabase Edge Function: napi határidő-emlékeztető e-mail.
//
// Kétféleképpen hívható:
//  1. Az ütemező (pg_cron) naponta egyszer, az „x-cron-secret” fejlécben a CRON_SECRET titokkal:
//     ekkor mindenkinek elküldi az összefoglalót, aki bekapcsolta (naponta legfeljebb egyszer).
//  2. Az alkalmazásból, bejelentkezett felhasználóként („Próba e-mail” gomb):
//     ekkor csak neki küld, azonnal.
//
// Telepítés: lásd UTMUTATO.md, 11. lépés. Szükséges titkok (Edge Functions → Secrets):
//   RESEND_API_KEY  – a Resend e-mail szolgáltató kulcsa
//   CRON_SECRET     – tetszőleges hosszú jelszó, ugyanaz, mint a reminders_cron.sql-ben
//   REMINDER_FROM   – (nem kötelező) feladó, pl. "Projektkövető <emlekezteto@sajatdomain.hu>"
//   APP_URL         – (nem kötelező) az alkalmazás címe, ez kerül a levélbe gombként
// A SUPABASE_URL és a SUPABASE_SERVICE_ROLE_KEY-t a Supabase magától adja, nem kell beállítani.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import {
  DEFAULT_REMINDER_SETTINGS, buildDigest, digestCount, renderDigestEmail, todayIn,
  type AreaLike, type ProjectLike, type ReminderSettings, type StepLike,
} from '../_shared/reminders.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

type Settings = ReminderSettings & { user_id: string; last_sent_on: string | null };

async function sendEmail(to: string, mail: { subject: string; text: string; html: string }) {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) throw new Error('Hiányzik a RESEND_API_KEY titok a Supabase-ben.');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: Deno.env.get('REMINDER_FROM') || 'Projektkövető <onboarding@resend.dev>',
      to: [to],
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    }),
  });
  if (!res.ok) throw new Error(`Az e-mail küldése nem sikerült (${res.status}): ${await res.text()}`);
}

const PAGE = 1000; // egy lekérdezés legfeljebb 1000 sort ad vissza

/** Egy tábla összes sora az adott felhasználótól, 1000-es adagokban (különben a többi csendben kimaradna). */
async function allRows<T>(db: SupabaseClient, table: string, columns: string, userId: string, activeOnly = false): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = db.from(table).select(columns).eq('user_id', userId);
    if (activeOnly) q = q.eq('status', 'active');
    const { data, error } = await q.order('id').range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return rows;
  }
}

/** Egy felhasználó összefoglalója; null, ha nincs benne semmi és nem próba-küldés. */
async function digestFor(db: SupabaseClient, userId: string, s: ReminderSettings, force: boolean) {
  const [areas, projects, steps, user] = await Promise.all([
    allRows<AreaLike>(db, 'areas', 'id, name', userId),
    allRows<ProjectLike>(db, 'projects', 'id, area_id, title, deadline, status', userId, true),
    allRows<StepLike>(db, 'steps', 'id, project_id, parent_id, title, deadline, done', userId),
    db.auth.admin.getUserById(userId),
  ]);
  if (user.error) throw new Error(user.error.message);
  const email = user.data.user?.email;
  if (!email) return null;

  const today = todayIn(s.time_zone);
  const digest = buildDigest({ areas, projects, steps }, s, today);
  if (!digestCount(digest) && !force) return null;

  const name = (user.data.user?.user_metadata?.name as string | undefined) || email.split('@')[0];
  const mail = renderDigestEmail(digest, name, Deno.env.get('APP_URL') || '');
  if (!digestCount(digest)) {
    mail.subject = 'Projektkövető: próba e-mail – ma nincs közelgő határidő';
  }
  return { email, mail, today };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  try {
    // 1. Ütemezett, mindenkinek szóló futás
    const cronSecret = Deno.env.get('CRON_SECRET');
    if (cronSecret && req.headers.get('x-cron-secret') === cronSecret) {
      const { data, error } = await db.from('reminder_settings').select('*').eq('email_enabled', true);
      if (error) throw new Error(error.message);
      let sent = 0;
      const failed: string[] = [];
      for (const s of (data ?? []) as Settings[]) {
        try {
          if (s.last_sent_on === todayIn(s.time_zone)) continue;
          const d = await digestFor(db, s.user_id, s, false);
          if (d) {
            await sendEmail(d.email, d.mail);
            sent++;
          }
          await db.from('reminder_settings').update({ last_sent_on: todayIn(s.time_zone) }).eq('user_id', s.user_id);
        } catch (e) {
          failed.push(`${s.user_id}: ${(e as Error).message}`);
        }
      }
      if (failed.length) console.error('Sikertelen küldések:', failed);
      return json({ sent, failed: failed.length });
    }

    // 2. Próba-küldés a bejelentkezett felhasználónak
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
    const { data: auth } = token ? await db.auth.getUser(token) : { data: { user: null } };
    if (!auth.user) return json({ error: 'Nincs jogosultság.' }, 401);

    const { data: row } = await db.from('reminder_settings').select('*').eq('user_id', auth.user.id).maybeSingle();
    const settings = { ...DEFAULT_REMINDER_SETTINGS, ...(row ?? {}) } as ReminderSettings;
    const d = await digestFor(db, auth.user.id, settings, true);
    if (!d) return json({ error: 'A fiókodhoz nem tartozik e-mail-cím.' }, 400);
    await sendEmail(d.email, d.mail);
    return json({ sent: 1, to: d.email });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
