# Projektkövető – terv

## Döntések (2026-12-04)

- **Többfelhasználós**: mindenki saját fiókkal lép be, és csak a saját adatait látja.
- **Üzemeltetés**: a felület a GitHub Pages-en fut (ingyenes, `felhasznalonev.github.io/projektkoveto`),
  az adatok és a bejelentkezés a Supabase-ben (ingyenes csomag). Saját domain később ráköthető.
- **Színszabályok elfogadva** (lásd lent).
- **Design**: sötét, lila neonos „glass” stílus a mintakép alapján (bal oldali ikonsáv, felső kereső/szűrő sáv,
  kártyarács középen, jobb oldali profil- és statisztikapanel).

## Fogalmak

| Entitás | Mezők |
|---|---|
| Terület | név, ikon (emoji), szín, sorrend |
| Projekt | terület, cím, leírás, határidő, állapot (aktív / archivált), létrehozás, befejezés, archiválás dátuma |
| Lépés | projekt, szülő lépés (allépésnél), cím, leírás, határidő, kész-e, befejezés dátuma, sorrend |

Kezdő területek minden új felhasználónál: Munka, Szolgálat, Edzés, Család, Oktatás, Szabadidő, Tanulás.

## Szabályok

- Új projekt csak legalább egy lépéssel menthető.
- Allépés csak egy szint mélyen. Ha egy lépésnek vannak allépései, akkor kész, ha minden allépése kész.
- A projekt kész, ha minden lépése kész.
- **Projekt színe** (ebben a sorrendben dől el):
  1. **zöld** – kész
  2. **fekete** – a határidő elmúlt
  3. **piros** – legfeljebb 3 nap van hátra, vagy a teljes időtartam legfeljebb 15%-a maradt
  4. **szürke** – még egy lépés sincs kész
  5. **sárga** – folyamatban
- A lépésdobozok ugyanígy színeződnek a saját határidejük alapján; a még hátralévő lépések halványak,
  az aktuális (első nem kész) lépés sárga.
- Archiválni csak kész projektet lehet; archiválva a területe alatt marad, onnan visszaállítható.
- Területet csak akkor lehet törölni, ha nincs alatta (archivált) projekt sem.

## Fázisok

1. **MVP** – bejelentkezés, területek, projektek, lépések/allépések, színlogika, archívum, mobilnézet. ✅ elkészült
2. **Élesítés** – Supabase projekt, GitHub repó, GitHub Pages. Útmutató: [UTMUTATO.md](UTMUTATO.md)
3. **Kényelmi funkciók** – áthúzásos sorrendezés, PWA (telefonra telepíthető), JSON export
4. **Bővítések** – e-mail/push emlékeztetők, ismétlődő projektek, naptár-feed, saját domain
