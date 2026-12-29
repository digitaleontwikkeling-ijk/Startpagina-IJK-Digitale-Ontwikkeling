# Startpagina IJK Digitale Ontwikkeling

Startpagina met drie ingangen: de IJK Toolbox Coach, projecten en digitale oplossingen. Een gewone statische pagina in
IJK-huisstijl, zonder buildstap.

| Bestand | Inhoud |
| --- | --- |
| `site/index.html` | Teksten en links |
| `site/projecten.html` | Projectenpagina; de gegevens staan in `site/projecten.json` |
| `site/oplossingen.html` | Digitale oplossingen; de gegevens staan in `site/oplossingen.json` |
| `site/beheer.html` | Projecten en oplossingen toevoegen, wijzigen en verwijderen |
| `site/stijl.css` | Vormgeving (IJK-huisstijl) |

**Bekijken:** `python3 -m http.server -d site`, en open http://localhost:8000.

**Projecten en oplossingen beheren:** open `beheer.html` op de site en log in met een GitHub-toegangscode (fine-grained token) die alleen
in deze repository mag schrijven (Contents: Read and write). Opslaan zet een commit op `main`; daarna wordt de site vanzelf
gepubliceerd. De repository en de site zijn openbaar, dus ook alle namen die je invult.

**Interesse in een oplossing:** vul in `site/oplossingen.js` bij `INTERESSE_EMAIL` een e-mailadres in. Dan krijgt elke
oplossing een knop "Ik heb interesse", die een e-mail klaarzet.

**Publiceren:** elke push naar `main` zet de map `site/` op GitHub Pages
(https://digitaleontwikkeling-ijk.github.io/Startpagina-IJK-Digitale-Ontwikkeling/).
Eenmalig instellen: Settings → Pages → Source: "GitHub Actions".

Iconen: [Lucide](https://lucide.dev) (ISC-licentie).
