# Startpagina IJK Digitale Ontwikkeling

Startpagina met drie ingangen: de IJK Toolbox Coach, projecten en experimenten. Een gewone statische pagina in
IJK-huisstijl, zonder buildstap.

| Bestand | Inhoud |
| --- | --- |
| `site/index.html` | Teksten en links |
| `site/projecten.html` | Projectenpagina; de gegevens staan in `site/projecten.json` |
| `site/beheer.html` | Projecten toevoegen, wijzigen en verwijderen |
| `site/stijl.css` | Vormgeving (IJK-huisstijl) |

**Bekijken:** `python3 -m http.server -d site`, en open http://localhost:8000.

**Projecten beheren:** open `beheer.html` op de site en log in met een GitHub-toegangscode (fine-grained token) die alleen
in deze repository mag schrijven (Contents: Read and write). Opslaan zet een commit op `main`; daarna wordt de site vanzelf
gepubliceerd. De repository en de site zijn openbaar, dus ook de namen van projecteigenaren.

**Een ingang openzetten:** zoek in `site/index.html` op `TODO`. Daar staat welke regel je vervangt door een knop met link.

**Publiceren:** elke push naar `main` zet de map `site/` op GitHub Pages
(https://digitaleontwikkeling-ijk.github.io/Startpagina-IJK-Digitale-Ontwikkeling/).
Eenmalig instellen: Settings → Pages → Source: "GitHub Actions".

Iconen: [Lucide](https://lucide.dev) (ISC-licentie).
