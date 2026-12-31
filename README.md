# Startpagina IJK Digitale Ontwikkeling

Startpagina met drie ingangen: de IJK Toolbox Coach, projecten en Inspiratie & Kennis. Een gewone statische pagina in
IJK-huisstijl, zonder buildstap.

| Bestand | Inhoud |
| --- | --- |
| `site/index.html` | Teksten en links |
| `site/projecten.html` | Projectenpagina; de gegevens staan in `site/projecten.json` |
| `site/inspiratie.html` | Inspiratie & Kennis in vier rubrieken (tegels); de gegevens staan in `site/inspiratie.json`, de beelden in `site/beelden/` |
| `site/oplossingen.html` | Stuurt het oude adres door naar `inspiratie.html` |
| `site/keuzes.js` | Vaste keuzelijsten: rubrieken, soorten en status |
| `site/beheer.html` | Projecten, Inspiratie & Kennis en KPI's beheren, met het KPI-overzicht |
| `site/stijl.css` | Vormgeving (IJK-huisstijl) |

**Bekijken:** `python3 -m http.server -d site`, en open http://localhost:8000.

**Inhoud beheren:** klik op de startpagina op "Inloggen als beheerder" (`beheer.html`) en log in met een GitHub-toegangscode (fine-grained token) die alleen
in deze repository mag schrijven (Contents: Read and write). Opslaan zet een commit op `main`; daarna wordt de site vanzelf
gepubliceerd. De repository en de site zijn openbaar, dus ook alle namen die je invult.

**KPI's:** de vier KPI's en alle cijfers staan **niet** in deze openbare repository, maar in de privé-repository
`Startpagina-KPI` (`kpis.json`, `cijfers.json`). `beheer.html` leest en schrijft ze met dezelfde toegangscode. De beheerder
van het GitHub-account maakt per persoon een toegangscode waarin ook die repository is geselecteerd; Contents: Read-only is
genoeg om mee te kijken. Welke KPI's bij een project horen, volgt uit het bereik (`site/bereiken.json`, te beheren op het tabblad Bereik). De rekenregels en het
meetjaar (`JAAR`) staan in `site/kpi.js`, het overzicht in `site/dashboard.js` en `site/grafiek.js`. Vrijgegeven resultaten
komen vanzelf in `site/resultaten.json` en zo op de projectenpagina. Wijzig dat bestand niet met de hand.

**Interesse in een automatisering:** de knop "Ik heb interesse" zet een e-mail klaar aan het adres bij `INTERESSE_EMAIL` in
`site/inspiratie.js`.

**Publiceren:** elke push naar `main` zet de map `site/` op GitHub Pages
(https://digitaleontwikkeling-ijk.github.io/Startpagina-IJK-Digitale-Ontwikkeling/).
Eenmalig instellen: Settings → Pages → Source: "GitHub Actions".

Iconen: [Lucide](https://lucide.dev) (ISC-licentie).
