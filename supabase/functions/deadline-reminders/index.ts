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

const TEST_GAP_MS = 10 * 60 * 1000; // két próba e-mail között legalább ennyi idő teljen el
const SEND_HOUR = 6; // a napi levél a felhasználó helyi ideje szerint reggel 6 után megy ki

/** Olyan hiba, amelynek a szövege megmutatható a felhasználónak (a többi csak a naplóba kerül). */
class UserError extends Error {}

/** A felhasználó helyi órája (0–23) a megadott időzónában. */
function localHour(timeZone: string, now = new Date()): number {
  try {
    return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(now));
  } catch {
    return now.getUTCHours() + 1; // ismeretlen időzóna: nagyjából magyar idő
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sendEmail(to: string, mail: { subject: string; text: string; html: string }, attempt = 1): Promise<void> {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) throw new UserError('Hiányzik a RESEND_API_KEY titok a Supabase-ben (UTMUTATO.md, 11. lépés).');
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
  // A Resend másodpercenként csak néhány levelet fogad: túl gyors küldésnél kis szünet után újra próbáljuk.
  if (res.status === 429 && attempt < 4) {
    await sleep(1100 * attempt);
    return sendEmail(to, mail, attempt + 1);
  }
  if (!res.ok) {
    // A Resend nyers válasza csak a naplóba kerül (Edge Functions → Logs), a böngészőbe érthető szöveg megy.
    console.error(`Resend hiba (${res.status}):`, await res.text());
    if (res.status === 401) throw new UserError('Hibás a RESEND_API_KEY titok. Ellenőrizd a Supabase-ben (UTMUTATO.md, 11. lépés).');
    if (res.status === 403 || res.status === 422) {
      throw new UserError('A Resend nem küldte el a levelet. Saját domain nélkül csak arra a címre küld, amellyel a Resendbe regisztráltál (UTMUTATO.md, 11. lépés).');
    }
    throw new UserError(`Az e-mail küldése nem sikerült (Resend, ${res.status}). Részletek: Supabase → Edge Functions → Logs.`);
  }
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
    const sentSecret = req.headers.get('x-cron-secret');
    if (sentSecret !== null && sentSecret !== cronSecret) {
      // Az ütemező hívott, de a titok hiányzik vagy nem egyezik: ezt jól láthatóan naplózzuk.
      console.error(cronSecret
        ? 'Ütemezett hívás rossz x-cron-secret értékkel: a reminders_cron.sql-ben más titok van, mint a CRON_SECRET-ben.'
        : 'Ütemezett hívás, de a CRON_SECRET titok nincs beállítva a Supabase-ben (UTMUTATO.md, 11. lépés).');
      return json({ error: 'Hibás vagy hiányzó CRON_SECRET.' }, 401);
    }
    if (cronSecret && sentSecret === cronSecret) {
      const { data, error } = await db.from('reminder_settings').select('*').eq('email_enabled', true);
      if (error) throw new Error(error.message);
      let sent = 0;
      const failed: string[] = [];
      for (const s of (data ?? []) as Settings[]) {
        const today = todayIn(s.time_zone);
        if (s.last_sent_on === today) continue;
        // Óránként fut; mindenki a saját helyi ideje szerint reggel kapja meg (nem éjszaka, más időzónában sem).
        if (localHour(s.time_zone) < SEND_HOUR) continue;
        // Mai nap lefoglalása egy lépésben: ha két futás egyszerre ér ide, csak az egyik kapja meg,
        // így a levél nem megy ki kétszer.
        const claim = await db.from('reminder_settings').update({ last_sent_on: today }).eq('user_id', s.user_id)
          .or(`last_sent_on.is.null,last_sent_on.neq.${today}`).select('user_id');
        if (claim.error) {
          failed.push(`${s.user_id}: ${claim.error.message}`);
          continue;
        }
        if (!claim.data?.length) continue; // egy másik futás már elküldte
        try {
          const d = await digestFor(db, s.user_id, s, false);
          if (d) {
            await sendEmail(d.email, d.mail);
            sent++;
            await sleep(600); // legfeljebb kb. 2 levél másodpercenként (Resend korlát)
          }
        } catch (e) {
          // Nem ment ki: a foglalás visszavonása, hogy a következő futás újra megpróbálhassa.
          await db.from('reminder_settings').update({ last_sent_on: s.last_sent_on }).eq('user_id', s.user_id);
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

    // Legfeljebb 10 percenként egy próba e-mail, hogy idegen ne használhassa el a napi levélkeretet.
    const since = new Date(Date.now() - TEST_GAP_MS).toISOString();
    const prev = await db.from('reminder_test_log').upsert(
      { user_id: auth.user.id, last_test_at: new Date(0).toISOString() }, { onConflict: 'user_id', ignoreDuplicates: true },
    );
    if (prev.error) throw new Error(prev.error.message);
    const before = await db.from('reminder_test_log').select('last_test_at').eq('user_id', auth.user.id).single();
    if (before.error) throw new Error(before.error.message);
    const claim = await db.from('reminder_test_log').update({ last_test_at: new Date().toISOString() })
      .eq('user_id', auth.user.id).lt('last_test_at', since).select('user_id');
    if (claim.error) throw new Error(claim.error.message);
    if (!claim.data?.length) return json({ error: 'Próba e-mailt 10 percenként egyszer lehet küldeni. Próbáld újra kicsit később.' }, 429);
    // Ha a küldés nem sikerül (pl. hiányzó kulcs), a korlát ne álljon útjába a javítás utáni újrapróbálásnak.
    const release = () => db.from('reminder_test_log').update({ last_test_at: before.data.last_test_at }).eq('user_id', auth.user!.id);

    const { data: row } = await db.from('reminder_settings').select('*').eq('user_id', auth.user.id).maybeSingle();
    const settings = { ...DEFAULT_REMINDER_SETTINGS, ...(row ?? {}) } as ReminderSettings;
    try {
      const d = await digestFor(db, auth.user.id, settings, true);
      if (!d) {
        await release();
        return json({ error: 'A fiókodhoz nem tartozik e-mail-cím.' }, 400);
      }
      await sendEmail(d.email, d.mail);
      return json({ sent: 1, to: d.email });
    } catch (e) {
      await release();
      throw e;
    }
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, 500);
    console.error(e);
    if (/does not exist|could not find the table|schema cache/i.test((e as Error).message)) {
      return json({ error: 'Az adatbázis régebbi a programnál: futtasd le újra a supabase/schema.sql fájlt (UTMUTATO.md, 3. lépés).' }, 500);
    }
    return json({ error: 'Belső hiba történt az e-mail küldőben. Részletek: Supabase → Edge Functions → Logs.' }, 500);
  }
});
