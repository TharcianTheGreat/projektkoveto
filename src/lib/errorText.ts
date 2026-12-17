/** Hungarian wording for the most common (English) Supabase error messages. Unknown ones stay as they are. */
const RULES: [RegExp, string | ((m: RegExpMatchArray) => string)][] = [
  [/invalid login credentials/i, 'Hibás e-mail-cím vagy jelszó.'],
  [/email not confirmed/i, 'Az e-mail-címed még nincs megerősítve. Nézd meg a postafiókodat (a levélszemét mappát is).'],
  [/user already registered/i, 'Ezzel az e-mail-címmel már van fiók. Jelentkezz be, vagy használd az „Elfelejtett jelszó” lehetőséget.'],
  [/password should be at least (\d+)/i, (m) => `A jelszó legyen legalább ${m[1]} karakter.`],
  [/new password should be different/i, 'Az új jelszó legyen más, mint a régi.'],
  [/invalid format|email address .* is invalid/i, 'Ez az e-mail-cím nem érvényes.'],
  [/email address not authorized/i, 'Erre a címre nem lehet levelet küldeni: a Supabase levélküldője nincs beállítva (UTMUTATO.md, 5/b. lépés).'],
  [/after (\d+) seconds/i, (m) => `Biztonsági okból csak ${m[1]} másodperc múlva próbálhatod újra.`],
  [/email rate limit|rate limit exceeded|too many requests/i, 'Túl sok próbálkozás rövid idő alatt. Várj egy kicsit, majd próbáld újra.'],
  [/signups? not allowed|signup is disabled/i, 'Új fiókot most nem lehet létrehozni (a regisztráció ki van kapcsolva).'],
  [/jwt expired|invalid jwt|refresh token/i, 'A bejelentkezésed lejárt. Lépj be újra.'],
  [/column .* does not exist|could not find the .* column/i, 'Az adatbázis régebbi a programnál: futtasd le újra a supabase/schema.sql fájlt (UTMUTATO.md, 3. lépés).'],
  [/row-level security/i, 'Ehhez nincs jogosultságod.'],
  [/foreign key/i, 'A hozzá tartozó elem (terület, projekt vagy lépés) közben megszűnt.'],
  [/duplicate key/i, 'Ez az elem már létezik.'],
];

export function errorText(message: string): string {
  for (const [re, out] of RULES) {
    const m = message.match(re);
    if (m) return typeof out === 'string' ? out : out(m);
  }
  return message;
}
