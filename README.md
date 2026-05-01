# Tidskompass

Tidskompass er en enkel webapp for ungdom som trenger støtte til tidsforståelse, planlegging og oversikt over dagen. Appen er laget for mobil, iPad og desktop, og kan publiseres direkte på GitHub Pages.

## Hva appen gjør

- Viser **nå**, **neste** og **senere** med tydelig dagsoversikt.
- Har visuell dagslinje fra 06:00 til 23:00.
- Har visuell nedtellingstimer.
- Lar deg legge inn aktiviteter med start, slutt, kategori, sted, forberedelsestid, notat og sjekkliste.
- Har øvelser for tidsforståelse: varighet, sluttid, realistisk planlegging og rekkefølge.
- Kan printe **dagsplan** og **ukeplan**.
- Lagrer alt lokalt i nettleseren med `localStorage`.
- Har eksport/import av backup som JSON.

## Filstruktur

```text
tidskompass/
├── index.html
├── style.css
├── manifest.webmanifest
├── README.md
├── data/
│   └── default_templates.json
├── src/
│   └── app.js
└── assets/
    └── icons/
        └── time-compass.svg
```

## Kjør lokalt

Du kan åpne `index.html` direkte i en nettleser. For best resultat kan du kjøre en enkel lokal server:

```bash
python3 -m http.server 8080
```

Åpne deretter:

```text
http://localhost:8080
```

## Publiser på GitHub Pages

1. Lag et nytt repository på GitHub.
2. Last opp alle filene i denne mappen til roten av repositoryet.
3. Gå til **Settings → Pages**.
4. Under **Build and deployment**, velg:
   - Source: `Deploy from a branch`
   - Branch: `main`
   - Folder: `/root`
5. Trykk **Save**.
6. GitHub viser en publiseringslenke etter kort tid.

## Pedagogisk idé

Appen forsøker å gjøre tid konkret og synlig:

- Tid vises som blokker, ikke bare klokkeslett.
- Neste hendelse vises tydelig.
- Forberedelsestid kan legges inn før selve aktiviteten.
- Sjekklister gjør fremdrift synlig.
- Printbare planer gjør det mulig å bruke appen sammen med papir, foresatte eller skole.
- Treningen bygger begreper som varighet, buffer, rekkefølge, starttid og sluttid.

## Personvern

Appen sender ingen data til en server. Alt lagres lokalt i nettleseren. Bruk eksport/import hvis planen skal flyttes til en annen enhet.

## Merk

Dette er et pedagogisk støtteverktøy. Det erstatter ikke faglig oppfølging, men kan brukes sammen med foresatte, skole, miljøterapeut, kontaktlærer eller andre støttepersoner.
