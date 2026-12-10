# Projektkövető

Területekre bontott projektkövető. A projektek lépésekből és allépésekből állnak, a határidők alapján
színes állapotjelzést kapnak, a kész projektek pedig a területük szerint archiválhatók. Többfelhasználós.

- **Terv és szabályok:** [TERV.md](TERV.md)
- **Élesítés lépésről lépésre:** [UTMUTATO.md](UTMUTATO.md)
- **Adatbázis séma:** [supabase/schema.sql](supabase/schema.sql)

## Technika

- React + TypeScript + Vite, statikus oldal a GitHub Pages-en ([.github/workflows/deploy.yml](.github/workflows/deploy.yml))
- Supabase: Postgres adatbázis, bejelentkezés, sorszintű jogosultságok (RLS)
- Supabase-beállítások nélkül demó módban fut (localStorage)

## Fejlesztés

```bash
npm install
npm run dev
```

Fontosabb fájlok:

- `src/lib/status.ts`: a színszabályok (zöld / fekete / piros / szürke / sárga)
- `src/store.tsx`: az összes adatművelet
- `src/data/`: demó és Supabase háttér
- `src/components/`: a felület elemei
