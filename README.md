# Finventory

A local-first web app for tracking fish stock across the racks and aquariums of a fish room.

- Angular 20 (standalone, zoneless, signals) + Tailwind CSS
- IndexedDB via Dexie. There's no backend and all data stays in the browser.
- Installable PWA, works offline

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Dev server at http://localhost:4200 |
| `npm run build` | Production build (with service worker) into `dist/` |
| `npm test` | Vitest unit tests for `src/app/domain` |
| `npm run typecheck` | Type-check the app and the specs |

## Layout

```
src/app/
  domain/      pure TypeScript: types, units, normalization, planners (no Angular/Dexie)
  db/          Dexie schema and repository functions (the only Dexie importer)
  state/       signal-based store services
  components/  reusable UI
  screens/     routed pages
spec/fixtures/ JSON test cases shared by the domain tests
```
