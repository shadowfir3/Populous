# Populous

- Edit application sources in `dist/`. Run `npm run build` and commit the regenerated root `index.html`.
- Run `npm test`. For UI changes, serve the repository root and check desktop and mobile layouts.
- Keep species indices and checkpoint fields backward compatible. Use the seeded RNG for simulation decisions.
- Use relative asset URLs so Pages works under `/Populous/`. Update the manifest, iOS icon, and service worker together when asset paths change.
