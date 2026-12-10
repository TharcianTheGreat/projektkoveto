# Élesítés lépésről lépésre

A végén az alkalmazás itt lesz elérhető, bármilyen eszközről:
**`https://<github-felhasználóneved>.github.io/projektkoveto/`**

Két ingyenes szolgáltatást használunk:

| Szolgáltatás | Mire kell |
|---|---|
| **GitHub** | Tárolja a programkódot, és kiszolgálja a weboldalt (GitHub Pages). |
| **Supabase** | Itt van az adatbázis és a bejelentkezés. Mindenki csak a saját projektjeit látja. |

> Tudnivaló: a GitHub nem árul domaint. Ingyen a fenti `….github.io/projektkoveto` címet kapod.
> Ha később saját címet szeretnél (pl. `projektek.hu`), azt egy domainregisztrátornál kell megvenni,
> és ráköthető (lásd a 11. lépést).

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

> A Supabase beépített levelezője óránként csak néhány e-mailt küld (megerősítés, jelszó-visszaállítás).
> Néhány felhasználónál ez bőven elég. Ha többen lesztek, később beköthető egy saját levelező (SMTP).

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
cd "/Users/edtistudio/Saját/Program Claude/projektkoveto"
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

   | Name | Secret |
   |---|---|
   | `VITE_SUPABASE_URL` | a Project URL a 4. lépésből |
   | `VITE_SUPABASE_ANON_KEY` | a publishable/anon kulcs a 4. lépésből |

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
4. Telefonon érdemes kitenni a kezdőképernyőre:
   - **iPhone (Safari):** Megosztás gomb → **Főképernyőhöz adás**
   - **Android (Chrome):** ⋮ menü → **Hozzáadás a kezdőképernyőhöz**

A családtagok ugyanígy regisztrálnak, és mindenki csak a saját projektjeit látja.

## 11. (Később) Saját domain

1. Vegyél egy domaint egy regisztrátornál (pl. Rackhost, Tárhely.eu vagy Namecheap).
2. A GitHubon a **Settings → Pages → Custom domain** mezőbe írd be a domaint, majd mentsd.
3. A regisztrátornál a DNS-beállításokban vegyél fel egy **CNAME** rekordot, amely a `<felhasznalonev>.github.io` címre mutat
   (aldomainnél, pl. `projektek.sajatdomain.hu`). Ez a legegyszerűbb megoldás.
4. Kapcsold be az **Enforce HTTPS** beállítást, amint elérhető.
5. A Supabase-ben (5. lépés) cseréld le a Site URL-t és a Redirect URL-t az új címre.

---

## Saját gépen futtatás (fejlesztéshez)

```bash
cd "/Users/edtistudio/Saját/Program Claude/projektkoveto" && npm install && npm run dev -- --port 5180
```

- `.env.local` fájl nélkül **demó módban** fut: mintaadatokkal, és az adatokat csak a böngésző tárolja.
- A valódi adatbázissal így futtathatod: másold le a `.env.example` fájlt `.env.local` néven, és töltsd ki a 4. lépés adataival.

## Ha valami nem működik

| Tünet | Megoldás |
|---|---|
| Az oldal üres, vagy „404” jelenik meg | Nézd meg az **Actions** fülön, hogy zöld-e a futás. A **Settings → Pages** alatt a forrás „GitHub Actions” legyen. |
| Az oldalon „Demó mód” felirat látszik | A 8. lépés titkai hiányoznak vagy elírtad a nevüket. Javítás után futtasd újra a workflow-t (9/3. lépés). |
| Nem jön meg a megerősítő e-mail | Nézd meg a spam mappát, vagy várj egy órát (a beépített levelező korlátja miatt). |
| A megerősítő link rossz oldalra visz | Ellenőrizd az 5. lépés címeit, a végén a `/` jellel együtt. |
| „Mentési hiba” üzenet | Futott a 3. lépés SQL-je? Futtasd le újra, nem okoz gondot. |
