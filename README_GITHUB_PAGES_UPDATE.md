# GitHub Pages updateplan — Daily Brrr v0.99c

Gebruik dit stappenplan wanneer je je bestaande GitHub Pages versie wil vervangen door v0.99c.

## Voor je uploadt

1. Open je huidige Daily Brrr app op Android of desktop.
2. Ga naar **Backup / Tools**.
3. Maak een **JSON backup** en bewaar die veilig.
4. Download en pak `daily-brrr-v0.99c.zip` uit.

## Upload naar GitHub

1. Open je GitHub repo, bijvoorbeeld `daily-brrr`.
2. Ga naar de root van de repo.
3. Klik **Add file → Upload files**.
4. Sleep de inhoud van de uitgepakte v0.99c-map naar GitHub. Upload/overschrijf minstens:
   - `index.html`
   - `manifest.webmanifest`
   - `service-worker.js`
   - `.nojekyll`
   - `assets/`
   - README-bestanden
5. Klik **Commit changes** naar `main`.

## Controleer publicatie

1. Ga naar **Settings → Pages**.
2. Wacht tot GitHub zegt dat de site live is.
3. Open je vaste URL, bijvoorbeeld `https://jouwnaam.github.io/daily-brrr/`.

## Op Android na de update

1. Open Daily Brrr via je startscherm-icoon.
2. Zie je nog oude styling of oude versie? Ga naar **Backup / Tools**.
3. Tik **Update/cache fix**.
4. Heropen de app.
5. Controleer in Backup / Tools dat de versie v0.99c is.

## Data behouden

Je data blijft normaal behouden zolang je dezelfde URL blijft gebruiken. Als je van repo, domein of pad verandert, ziet de browser dat als een nieuwe app. Herstel dan je JSON backup via Import.


## Web-upload veilige versie

Deze map is aangepast zodat ze onder de GitHub web-upload limiet van 100 bestanden blijft. De grote asset-sheets zijn weggelaten; de uitgesneden assets die de app gebruikt blijven aanwezig. Upload de volledige inhoud van deze map in één keer via GitHub → Add file → Upload files.
