# Daily Brrr v0.99c

Finale pre-1.0 polish build.

Nieuw / aangescherpt:
- versie, cache en manifest naar v0.99c
- migratie vanaf v0.99b inbegrepen
- asset/game UI behouden met fallback CSS
- eerste-start melding om backup te maken vóór GitHub Pages update
- install/update instructies uitgebreid in de app en in README_GITHUB_PAGES_UPDATE.md
- service worker cache-bump zodat Android/Chrome nieuwe assets ophaalt
- diagnostiek vermeldt de GitHub Pages update-flow

Gebruik `index.html` via GitHub Pages/Vercel/Netlify voor Android PWA installatie.

Belangrijk: upload bij GitHub Pages de inhoud van deze map naar je repo-root. Laat `index.html`, `manifest.webmanifest`, `service-worker.js` en `assets/` rechtstreeks in de root staan.
