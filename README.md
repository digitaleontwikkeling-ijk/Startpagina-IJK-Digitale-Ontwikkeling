# Startpagina IJK Digitale Ontwikkeling

Startpagina met drie ingangen: de IJK Toolbox Coach, projecten en Inspiratie & Kennis. Een gewone statische pagina in
IJK-huisstijl, zonder buildstap.

| Bestand | Inhoud |
| --- | --- |
| `site/index.html` | Teksten en links |
| `site/projecten.html` | Projectenpagina, door iedereen te bewerken (proefversie); de gegevens staan in `site/projecten.json` |
| `site/opslag.js` | Lezen en bewaren van projecten op de projectenpagina; hier sluit straks de interne database op aan |
| `site/velden.js` | Formuliervelden, gedeeld door de projectenpagina en het beheer |
| `site/inspiratie.html` | Inspiratie & Kennis in vier rubrieken (tegels); de gegevens staan in `site/inspiratie.json`, de beelden in `site/beelden/` |
| `site/oplossingen.html` | Stuurt het oude adres door naar `inspiratie.html` |
| `site/keuzes.js` | Vaste keuzelijsten: rubrieken, soorten, bereik en status |
| `site/beheer.html` | Projecten, Inspiratie & Kennis en KPI's beheren, met het dashboard Resultaten & Impact |
| `site/stijl.css` | Vormgeving (IJK-huisstijl) |

**Bekijken:** `python3 -m http.server -d site`, en open http://localhost:8000.

**Projecten bewerken (proefversie):** iedereen kan op de projectenpagina projecten toevoegen en wijzigen. Zolang de site
statisch en openbaar is, blijven die wijzigingen in de browser van de gebruiker en zien anderen (en het beheer) ze niet. Bij
de interne versie wordt `site/opslag.js` gekoppeld aan de lokale database. Het inloggen, de rechten en de historie van
wijzigingen horen dan op de server.

**Inhoud beheren:** klik op de startpagina op "Inloggen als beheerder" (`beheer.html`) en log in met een GitHub-toegangscode (fine-grained token) die alleen
in deze repository mag schrijven (Contents: Read and write). Opslaan zet een commit op `main`; daarna wordt de site vanzelf
gepubliceerd. De repository en de site zijn openbaar, dus ook alle namen die je invult.

**KPI's:** het register, de projectkoppelingen en de meetwaarden staan **niet** in deze openbare repository, maar in de
privé-repository `Startpagina-KPI` (`kpis.json`, `koppelingen.json`, `metingen.json`). `beheer.html` leest en schrijft ze met
dezelfde toegangscode. De beheerder van het GitHub-account maakt per persoon een toegangscode waarin ook die repository is
geselecteerd; Contents: Read-only is genoeg om mee te kijken. Vrijgegeven meetwaarden
komen vanzelf in `site/resultaten.json` en zo op de projectenpagina. Wijzig dat bestand niet met de hand. De rekenregels,
ook tegen dubbeltellingen, staan in `site/kpi.js`; het dashboard staat in `site/dashboard.js` en `site/grafiek.js`.

**Interesse in een automatisering:** de knop "Ik heb interesse" zet een e-mail klaar aan het adres bij `INTERESSE_EMAIL` in
`site/inspiratie.js`.

**Publiceren:** elke push naar `main` zet de map `site/` op GitHub Pages
(https://digitaleontwikkeling-ijk.github.io/Startpagina-IJK-Digitale-Ontwikkeling/).
Eenmalig instellen: Settings → Pages → Source: "GitHub Actions".

Iconen: [Lucide](https://lucide.dev) (ISC-licentie).
