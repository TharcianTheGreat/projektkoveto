-- Projektkövető – napi határidő-emlékeztető ütemezése
-- Akkor futtasd (SQL Editor → New query → beillesztés → Run), amikor a „deadline-reminders”
-- függvény már telepítve van, és a titkok be vannak állítva (UTMUTATO.md, 11. lépés).
--
-- A két helyőrzőt a Supabase SQL szerkesztőjébe bemásolva cseréld ki, NE ebben a fájlban
-- (a kód nyilvános a GitHubon, a titok így oda is felkerülne):
--   PROJEKT-AZONOSITO  → a Supabase projekted azonosítója (a projekt címében: https://PROJEKT-AZONOSITO.supabase.co)
--   IDE-A-CRON-TITKOT  → ugyanaz a CRON_SECRET, amit az Edge Functions → Secrets alatt megadtál

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Ha korábban már ütemezted, előbb töröljük a régit (első futtatáskor ez nem csinál semmit).
select cron.unschedule(jobid) from cron.job where jobname = 'projektkoveto-emlekezteto';

-- Óránként fut; a levél mindenkinek a saját helyi ideje szerint reggel 6 után megy ki, naponta egyszer.
select cron.schedule(
  'projektkoveto-emlekezteto',
  '0 * * * *',
  $$
  select net.http_post(
    url := 'https://PROJEKT-AZONOSITO.supabase.co/functions/v1/deadline-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'IDE-A-CRON-TITKOT'),
    body := '{}'::jsonb,
    -- 2 perc: sok felhasználónál a küldés tovább tart, mint az alapértelmezett 5 másodperc.
    timeout_milliseconds := 120000
  );
  $$
);
