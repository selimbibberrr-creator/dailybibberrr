# Daily Brrr v0.98

Lokale mobiele PWA voor planning, habits, projectlogs, werkrooster, vrije momenten, XP/quests en chaos-control.

## Nieuw in v0.98

- Android-install-ready PWA-configuratie.
- Verbeterd manifest met scope, id, shortcuts, maskable icons en portrait orientation.
- Service worker cache naar v0.98.
- Installatiepaneel in de app met status, uitleg en update/cache-fix knoppen.
- README_INSTALL_ANDROID.md toegevoegd.
- .nojekyll toegevoegd voor GitHub Pages.

## Belangrijk

De standalone HTML is handig om snel te testen, maar Android/Chrome installeert een PWA pas volwaardig via HTTPS.
Gebruik de ZIP voor GitHub Pages, Vercel of Netlify.

## Lokale data

Daily Brrr bewaart data lokaal in de browser/app. Gebruik altijd dezelfde URL om dezelfde localStorage te behouden.
Maak regelmatig een JSON backup via Backup > JSON backup.
