# Élesítés lépésről lépésre

A végén az alkalmazás itt lesz elérhető, bármilyen eszközről:
**`https://<github-felhasználóneved>.github.io/projektkoveto/`**

Két ingyenes szolgáltatást használunk:

| Szolgáltatás | Mire kell |
|---|---|
| **GitHub** | Tárolja a programkódot, és kiszolgálja a weboldalt (GitHub Pages). |
| **Supabase** | Itt van az adatbázis és a bejelentkezés. Mindenki csak a saját projektjeit látja. |
| **Resend** (nem kötelező) | Ez küldi ki a napi határidő-emlékeztető e-mailt (11. lépés). Havi 3000 levélig ingyenes. |

> Tudnivaló: a GitHub nem árul domaint. Ingyen a fenti `….github.io/projektkoveto` címet kapod.
> Ha később saját címet szeretnél (pl. `projektek.hu`), azt egy domainregisztrátornál kell megvenni,
> és ráköthető (lásd a 12. lépést).
>
> ⚠️ Biztonsági tudnivaló: a `….github.io` címen a böngésző egy „háznak” tekinti a GitHub-fiókod **összes**
> GitHub Pages oldalát. Ha erről a fiókról később más weboldalt is közzéteszel (pl. egy kipróbált sablont),
> az az oldal hozzáférhetne a Projektkövető bejelentkezéséhez és a gépen tárolt adataihoz.
> Ezért ezen a GitHub-fiókon csak a Projektkövetőt tedd közzé, vagy használj saját (al)domaint (12. lépés).

Körülbelül 30–40 perc az egész. Ahol a 🤖 jel van, azt a lépést szólj, és megcsinálom helyetted.

---

## 1. GitHub fiók

1. Nyisd meg: <https://github.com/signup>
2. Regisztrálj (e-mail cím, jelszó, felhasználónév).
3. **Jegyezd fel a felhasználóneved.** Ebből lesz a webcím: `felhasznalonev.github.io`.

## 2. Supabase fiók és projekt

1. Nyisd meg: <https://supabase.com>, majd kattints a **Start your project** gombra.
2. Válaszd a **Continue with GitHub** lehetőséget, így nem kell új jelszó.
3. Kattints a **New project** gombra, és add meg:
   - **Name:** `projektkoveto`
   - **Database Password:** kattints a **Generate a password** gombra, és **mentsd el egy biztos helyre**.
     (Az alkalmazás működéséhez nem kell, csak vészhelyzetben.)
   - **Region:** `Central EU (Frankfurt)`, mert ez van a legközelebb.
4. Kattints a **Create new project** gombra, és várj 1–2 percet, amíg elkészül.

## 3. Az adatbázis táblák létrehozása

1. A Supabase bal oldali menüjében kattints az **SQL Editor** pontra.
2. Kattints a **New query** gombra.
3. Nyisd meg a projektmappában a [`supabase/schema.sql`](supabase/schema.sql) fájlt, másold ki a **teljes** tartalmát,
   és illeszd be a Supabase szerkesztőjébe.
4. Kattints a jobb alsó **Run** gombra. A „Success. No rows returned” üzenet jelzi, hogy minden rendben ment.

Ez létrehozza a területek, projektek és lépések tábláit. Beállítja azt is, hogy mindenki csak a saját adatait
lássa, és hogy minden új felhasználó megkapja a 7 kezdő területet.

> 🔁 **Frissítéskor:** ha a program új változata a `supabase/schema.sql` fájlt is módosította, futtasd le
> újra ugyanígy (bármikor nyugodtan megismételhető, a meglévő adatokat nem bántja). Enélkül az új mezők
> mentése hibát ad („column … does not exist”).

## 4. A Supabase kulcsok kimásolása

1. Bal lent kattints a ⚙️ **Project Settings** pontra, majd válaszd az **API** (vagy **API Keys** / **Data API**) menüt.
2. Két adatra lesz szükség. Másold ki őket egy jegyzetbe:
   - **Project URL**, valahogy így: `https://abcdefgh.supabase.co`
   - **Publishable key** (régebbi felületen: **anon public** kulcs). Hosszú szöveg, `sb_publishable_…` vagy `eyJ…` kezdettel.

> ⚠️ A **secret** vagy **service_role** kulcsot **soha** ne másold be sehova! Az teljes hozzáférést ad.
> A publishable/anon kulcs nyilvános kulcsnak készült, nyugodtan bekerülhet a weboldalba.

## 5. A bejelentkezés beállítása

1. A Supabase bal oldali menüjében válaszd ezt: **Authentication → URL Configuration**.
2. A **Site URL** mezőbe írd be: `https://<felhasznalonev>.github.io/projektkoveto/`
3. A **Redirect URLs** részben az **Add URL** gombbal vedd fel ugyanezt a címet, valamint ezt:
   `http://localhost:5180/` (ez a gépeden való teszteléshez kell).
4. Kattints a **Save** gombra.

### 5/b. Levélküldés a regisztrációhoz (fontos, ha rajtad kívül más is használja)

> ⚠️ A Supabase beépített levelezője **csak a Supabase-projekt saját csapattagjainak** küld levelet
> (és nekik is legfeljebb óránként 2-t). A családtagjaid tehát **nem kapnák meg** a megerősítő levelet,
> és nem tudnának belépni. Válassz az alábbi két megoldás közül.

**A) Egyszerű megoldás: megerősítő levél nélkül** (családi használatra elég)
1. A Supabase-ben: **Authentication → Sign In / Providers → Email**. Kapcsold ki a **Confirm email** kapcsolót, majd **Save**.
   Így a regisztráció után azonnal be lehet lépni, levél nélkül.
2. Amikor mindenki regisztrált, ugyanezen az oldalon (**User Signups** rész) kapcsold ki az
   **Allow new users to sign up** kapcsolót. Így idegenek nem tudnak fiókot nyitni.
   Ha később új családtag jön, kapcsold vissza, amíg regisztrál.
3. Hátránya: az „Elfelejtett jelszó” levél továbbra sem érkezik meg másnak. Ha kell, használd a B) megoldást.

**B) Teljes megoldás: saját levelező (SMTP) Gmaillel**
1. A Google-fiókodban kapcsold be a **kétlépcsős azonosítást**, majd a <https://myaccount.google.com/apppasswords>
   oldalon készíts egy **alkalmazásjelszót** (név: `projektkoveto`). Egy 16 betűs jelszót kapsz. Ezt csak a következő
   pontban használd, ne küldd el senkinek, nekem se.
2. A Supabase-ben: **Authentication → Emails → SMTP Settings**, kapcsold be az **Enable custom SMTP** kapcsolót:

   | Mező | Érték |
   |---|---|
   | Sender email | a Gmail-címed |
   | Sender name | `Projektkövető` |
   | Host | `smtp.gmail.com` |
   | Port number | `465` |
   | Username | a Gmail-címed |
   | Password | az alkalmazásjelszó (szóközök nélkül) |

3. **Save**. Ezután a megerősítő és a jelszó-visszaállító levelek bárkinek megérkeznek, a te címedről.
   (Ha van saját domained, a Resend is használható itt, lásd a Resend „Send with Supabase SMTP” leírását.)

## 6. GitHub tároló (repository) létrehozása  🤖

1. Nyisd meg: <https://github.com/new>
2. **Repository name:** `projektkoveto`
3. Válaszd a **Public** beállítást. Az ingyenes GitHub Pages csak nyilvános tárolóval működik.
   Ez csak a programkódot teszi láthatóvá, **az adataidat nem**: azok a Supabase-ben vannak, jelszóval védve.
4. A README és a .gitignore jelölőnégyzeteket hagyd **üresen**.
5. Kattints a **Create repository** gombra.

## 7. A kód feltöltése  🤖

Ezt a lépést szívesen megcsinálom helyetted. Ha magad csinálnád, nyiss egy Terminált, és futtasd le a
parancsokat egyenként (a `<felhasznalonev>` helyére a saját GitHub-neved kerül):

```bash
cd ~/"Saját/Program Claude/projektkoveto"
```

```bash
git add .
```

```bash
git commit -m "Projektkövető első változat"
```

```bash
git branch -M main
```

```bash
git remote add origin https://github.com/<felhasznalonev>/projektkoveto.git
```

```bash
git push -u origin main
```

Az első feltöltésnél a GitHub bejelentkezést kér. A legegyszerűbb, ha előtte lefuttatod a `gh auth login`
parancsot, és a böngészőben jóváhagyod.

## 8. A Supabase kulcsok megadása a GitHubon

1. A GitHubon nyisd meg a tárolót, és kattints a **Settings** fülre.
2. A bal menüben válaszd ezt: **Secrets and variables → Actions**.
3. Kattints a **New repository secret** gombra, és vegyél fel két titkot:

   | Name mezőbe ezt írd | Secret mezőbe ezt illeszd be |
   |---|---|
   | `VITE_SUPABASE_URL` | a 4. lépésben kimásolt **Project URL**, pl. `https://abcdefgh.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | a 4. lépésben kimásolt **publishable/anon kulcs**, pl. `sb_publishable_…` |

   > ⚠️ A Secret mezőbe a **kimásolt értéket** illeszd be, ne a táblázat leírását.
   > Az URL `https://`-sel kezdődik és `.supabase.co`-ra végződik; idézőjel és szóköz nélkül.
   > Ha rossz értéket adtál meg, a titok neve melletti ceruzával (**Update**) írhatod felül.

## 9. A GitHub Pages bekapcsolása

1. A tárolóban nyisd meg a **Settings → Pages** oldalt.
2. A **Build and deployment → Source** mezőben válaszd a **GitHub Actions** lehetőséget.
3. Menj az **Actions** fülre. Bal oldalt kattints a **Közzététel GitHub Pages-re** pontra, majd a **Run workflow → Run workflow** gombra.
4. Várj 1–2 percet, amíg zöld pipa ✅ jelenik meg.
5. Nyisd meg ezt a címet: `https://<felhasznalonev>.github.io/projektkoveto/` 🎉

Ezután minden új kódváltozat a `git push` után magától frissül az oldalon.

## 10. Az első belépés

1. Az oldalon kattints a **Regisztráció** fülre, és add meg a neved, e-mail címed és jelszavad (legalább 8 karakter).
2. Kattints a megerősítő e-mailben érkező linkre. Ezután be tudsz lépni.
3. A 7 kezdő terület automatikusan megjelenik.
4. Telefonon és táblagépen telepítsd appként (saját ikon, saját ablak, internet nélkül is megnyílik):
   - **Android (Chrome)** és **számítógép (Chrome, Edge):** a jobb oldali panelen megjelenő **Telepítés** gomb,
     vagy a böngésző menüjében **Alkalmazás telepítése / Hozzáadás a kezdőképernyőhöz**.
   - **iPhone, iPad (Safari):** Megosztás gomb (négyzet felfelé mutató nyíllal) → **Főképernyőhöz adás**.
   - Ha a kártyát bezártad, a böngésző menüjéből bármikor telepítheted.
   - Az app az új változatokat magától letölti; a következő megnyitáskor már az új változat fut.

A családtagok ugyanígy regisztrálnak, és mindenki csak a saját projektjeit látja.

## 11. Határidő-emlékeztető e-mail (nem kötelező)

Ha bekapcsolod, reggelente e-mailt kapsz a lejárt és a hamarosan lejáró projektjeidről és lépéseidről.
Ha aznap nincs ilyen, nem jön levél. A levelet a Supabase egy kis szerveren futó programja (*Edge Function*) küldi,
naponta egyszer, a **Resend** nevű levelező szolgáltatáson keresztül.

**1. Az adatbázis frissítése.** Futtasd le újra a `supabase/schema.sql` fájlt a 3. lépés szerint.
Ez létrehozza az emlékeztető beállításainak tábláját. A meglévő adatokhoz nem nyúl.

**2. Resend fiók és kulcs.**
1. Regisztrálj a [resend.com](https://resend.com) oldalon (ingyenes).
2. Bal oldalt **API Keys → Create API Key**. Név: `projektkoveto`, jogosultság: **Sending access**. Másold ki a kulcsot (`re_…`kal kezdődik).
   Ezt csak egyszer mutatja meg, és **senkinek ne küldd el**, nekem se: a következő lépésben közvetlenül a Supabase-be írod be.

> Saját domain nélkül a Resend **csak arra az e-mail-címre** küld, amellyel regisztráltál.
> Ha mások is használják az alkalmazást, és nekik is kellene levél: a Resendben **Domains → Add domain**,
> majd a megadott DNS-rekordokat felveszed a domainregisztrátornál. Utána a `REMINDER_FROM` titokban
> megadhatsz egy saját feladót, például `Projektkövető <emlekezteto@sajatdomain.hu>`.

**3. Titkok a Supabase-ben.** A Supabase-ben: **Edge Functions → Secrets** (vagy **Project Settings → Edge Functions**). Vedd fel ezeket:

| Név | Érték |
|---|---|
| `RESEND_API_KEY` | az előző pontban kimásolt `re_…` kulcs |
| `CRON_SECRET` | egy hosszú, véletlenszerű jelszó, amit csak ide és a 6. pontba írsz be. Így készíthetsz egyet a Terminálban: `openssl rand -hex 24` |
| `APP_URL` | az alkalmazás címe, pl. `https://<felhasználónév>.github.io/projektkoveto/` (ez lesz a gomb a levélben) |
| `REMINDER_FROM` | nem kötelező, csak saját domainnel (lásd fent) |

A `SUPABASE_SERVICE_ROLE_KEY`-t **ne** add meg és ne másold sehová: a Supabase magától odaadja a programnak.

**4. Az e-mail küldő program telepítése**  🤖
Ehhez egyszer be kell jelentkezned a Supabase parancssori eszközébe. A böngészőben nyílik meg, a belépést te végzed:

```bash
cd ~/"Saját/Program Claude/projektkoveto" && npx supabase login
```

Utána ez telepíti a programot. A `PROJEKT-AZONOSITO` a projekted címében van: `https://PROJEKT-AZONOSITO.supabase.co`.

```bash
cd ~/"Saját/Program Claude/projektkoveto" && npx supabase functions deploy deadline-reminders --no-verify-jwt --project-ref PROJEKT-AZONOSITO
```

> A `--no-verify-jwt` azért kell, mert a reggeli ütemező nem bejelentkezett felhasználóként hívja a programot.
> (A `supabase/config.toml` is ezt rögzíti, így egy későbbi újratelepítésnél sem kapcsol vissza.)
> A program ezért maga ellenőrzi a hívót: vagy a `CRON_SECRET` jelszót kéri, vagy egy bejelentkezett felhasználót.

**5. Próba.** Az alkalmazásban: **Beállítások → Határidő-emlékeztető → Próba e-mail küldése most**.
Pár percen belül meg kell érkeznie (nézd meg a levélszemét mappát is). Ha hibát ír ki, lásd a táblázatot a végén.

**6. A napi ütemezés.** Nyisd meg a `supabase/reminders_cron.sql` fájlt, másold ki a **teljes** tartalmát, és illeszd be
a Supabase **SQL Editor**ébe (**New query**). **Ott, a Supabase szerkesztőjében** cseréld ki a két helyőrzőt:
- `PROJEKT-AZONOSITO`: ugyanaz, mint a 4. pontban;
- `IDE-A-CRON-TITKOT`: a 3. pontban megadott `CRON_SECRET`.

> ⚠️ A titkot **ne** írd bele a gépeden lévő fájlba, és ha mégis megtörtént, ne mentsd el! A kód nyilvános a GitHubon,
> a következő feltöltéssel a titok is nyilvános lenne, és bárki éjszakai leveleket küldhetne vele.

Ezután kattints a **Run** gombra. Óránként fut, és mindenkinek a saját helyi ideje szerint reggel 6 után, naponta egyszer küld levelet.
A futásokat a Supabase-ben az **Integrations → Cron** alatt láthatod.

**7. Bekapcsolás.** Az alkalmazásban: **Beállítások → Napi e-mail emlékeztető** kapcsoló. Itt azt is beállíthatod,
hány nappal a határidő előtt kerüljön be egy tétel. Az előnézet mutatja, mi lenne a mai levélben.
Ezt minden felhasználó magának kapcsolja be.

## 12. (Később) Saját domain

1. Vegyél egy domaint egy regisztrátornál (pl. Rackhost, Tárhely.eu vagy Namecheap).
2. A GitHubon a **Settings → Pages → Custom domain** mezőbe írd be a domaint, majd mentsd.
3. A regisztrátornál a DNS-beállításokban vegyél fel egy **CNAME** rekordot, amely a `<felhasznalonev>.github.io` címre mutat
   (aldomainnél, pl. `projektek.sajatdomain.hu`). Ez a legegyszerűbb megoldás.
4. Kapcsold be az **Enforce HTTPS** beállítást, amint elérhető.
5. A Supabase-ben (5. lépés) cseréld le a Site URL-t és a Redirect URL-t az új címre.

---

## Saját gépen futtatás (fejlesztéshez)

```bash
cd ~/"Saját/Program Claude/projektkoveto" && npm install && npm run dev -- --port 5180
```

- `.env.local` fájl nélkül **demó módban** fut: mintaadatokkal, és az adatokat csak a böngésző tárolja.
- A valódi adatbázissal így futtathatod: másold le a `.env.example` fájlt `.env.local` néven, és töltsd ki a 4. lépés adataival.

## Ha valami nem működik

| Tünet | Megoldás |
|---|---|
| Az oldal üres, vagy „404” jelenik meg | Nézd meg az **Actions** fülön, hogy zöld-e a futás. A **Settings → Pages** alatt a forrás „GitHub Actions” legyen. |
| Az oldal teljesen üres, a böngésző konzoljában „Invalid URL” hiba | A 8. lépés titkaiban nem a valódi érték van. Írd felül őket (ceruza ikon), majd futtasd újra a workflow-t. |
| Az oldalon „Demó mód” felirat látszik | A 8. lépés titkai hiányoznak vagy elírtad a nevüket. Javítás után futtasd újra a workflow-t (9/3. lépés). |
| Nem jön meg a megerősítő e-mail | A beépített levelező csak a Supabase-projekt csapattagjainak küld, óránként 2 levelet. Lásd az 5/b. lépést. Ha beállítottad, nézd meg a spam mappát is. |
| „Email address not authorized” hiba | Ugyanez az ok: az 5/b. lépés hiányzik. |
| A megerősítő link rossz oldalra visz | Ellenőrizd az 5. lépés címeit, a végén a `/` jellel együtt. |
| „Mentési hiba” üzenet | Futott a 3. lépés SQL-je? Futtasd le újra, nem okoz gondot. |
| „Az e-mail küldő még nincs telepítve” | A 11/4. pont hiányzik, vagy más projektbe telepítetted. |
| „Hiányzik a RESEND_API_KEY titok” | A 11/3. pont titkát nézd meg: pontosan ez legyen a neve. Javítás után nem kell újratelepíteni. |
| „…(403)…You can only send testing emails to your own email address” | Saját domain nélkül a Resend csak a regisztrált címedre küld (lásd 11/2.). |
| „column … does not exist” vagy „Could not find the … column” hiba mentéskor | Az adatbázis régebbi a programnál: futtasd le újra a `supabase/schema.sql` fájlt (3. lépés). |
| „Hiányzik az adatbázisból az emlékeztető táblája” | Futtasd le újra a `supabase/schema.sql` fájlt (3. lépés). |
| A próba e-mail megjön, a reggeli nem | Be van kapcsolva a Beállításokban? Lefutott a 11/6. pont SQL-je, és jók benne a helyőrzők? Az **Integrations → Cron** alatt látod, futott-e. Ha a **Edge Functions → Logs** alatt „CRON_SECRET” hibát látsz, a titok a két helyen nem egyezik. |
