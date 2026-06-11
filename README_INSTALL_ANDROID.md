# Daily Brrr installeren op Android

## Kort

Een los `standalone.html` bestand kan op Android niet echt als PWA installeren met service worker/offline-cache. Gebruik de PWA-map uit deze ZIP en zet die via HTTPS online.

## Aanbevolen route: GitHub Pages

1. Maak een nieuwe GitHub repository, bijvoorbeeld `daily-brrr`.
2. Upload alle bestanden uit deze map naar de root van de repository:
   - `index.html`
   - `manifest.webmanifest`
   - `service-worker.js`
   - `assets/`
   - `.nojekyll`
3. Ga in GitHub naar **Settings → Pages**.
4. Kies branch `main` en folder `/root`.
5. Open de GitHub Pages URL op je Android toestel in Chrome.
6. Tik op Chrome menu `⋮`.
7. Kies **App installeren** of **Toevoegen aan startscherm**.
8. Open Daily Brrr daarna via het app-icoon.

## Belangrijk voor data

Daily Brrr bewaart alles lokaal per browser en per URL. Gebruik dus altijd dezelfde URL, bijvoorbeeld:

```txt
https://jouwnaam.github.io/daily-brrr/
```

Verander je later van domein, maak dan eerst een JSON backup en importeer die op de nieuwe URL.

## Update naar nieuwe versie

1. Maak in Daily Brrr eerst een JSON backup.
2. Upload de nieuwe bestanden naar dezelfde GitHub repo/URL.
3. Open Daily Brrr op Android.
4. Ga naar **Backup → Installeren als app**.
5. Tik **Update/cache fix** wanneer de oude versie blijft hangen.

## Vercel of Netlify

Dit werkt ook met Vercel of Netlify. Upload/deploy dezelfde projectmap en open de HTTPS URL op Android Chrome.
