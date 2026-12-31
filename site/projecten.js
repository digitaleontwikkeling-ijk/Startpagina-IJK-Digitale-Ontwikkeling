import { STATUS, el } from "./keuzes.js";
import { getal } from "./kpi.js";
import { laad, tabel } from "./overzicht.js";

const volgorde = Object.keys(STATUS);
const vak = document.getElementById("projecten");

/** Alleen vrijgegeven resultaten: resultaten.json bevat niets anders. */
function resultatenVan(project, resultaten) {
  const eigen = resultaten.filter((r) => r.project === project.id);
  return eigen.length ? eigen.map((r) => el("p", {}, `${r.titel}: `, el("strong", { textContent: getal(r.waarde, r.eenheid) }), ` (${r.periode})`,
    ...(r.nulmeting === undefined ? [] : [el("br"), `Nulmeting ${r.nulmeting_jaar}: ${getal(r.nulmeting, r.eenheid)}`]))) : ["Er zijn nog geen resultaten gepubliceerd."];
}

/** Een kopje met de tekst eronder. */
const veld = (kop, inhoud, className = "") => el("div", { className }, el("dt", { textContent: kop }), el("dd", {}, ...[inhoud].flat()));

try {
  const [projecten, bereiken, resultaten] = await Promise.all([laad("projecten"), laad("bereiken"), laad("resultaten").catch(() => [])]);
  const bereikVan = (p) => bereiken.find((b) => b.id === p.bereik)?.titel ?? "–";
  projecten.sort((a, b) => volgorde.indexOf(a.status) - volgorde.indexOf(b.status));
  vak.replaceChildren(projecten.length
    ? tabel(projecten, {
      bijschrift: "Overzicht van projecten",
      eersteKolom: "Project",
      kolommen: [
        ["Bereik", bereikVan],
        ["Eigenaar business", (p) => p.eigenaar_business],
        ["Status", (p) => STATUS[p.status]],
      ],
      details: (p) => [el("dl", { className: "projectinfo" },
        veld("Naam van het project", p.titel, "projectinfo__breed projectinfo__naam"),
        veld("Beschrijving", p.beschrijving, "projectinfo__breed projectinfo__tekst"),
        veld("Bereik", bereikVan(p)),
        veld("Eigenaar vanuit de businessteams", p.eigenaar_business),
        veld("Verantwoordelijke vanuit team Digitale Ontwikkeling", p.eigenaar_do),
        veld("Status", STATUS[p.status]),
        veld("Resultaten", resultatenVan(p, resultaten), "projectinfo__breed resultaten"),
      )],
    })
    : el("p", { textContent: "Er zijn nog geen projecten gepubliceerd." }));
} catch {
  vak.replaceChildren(el("p", { textContent: "De projecten kunnen nu niet worden geladen. Probeer het later opnieuw." }));
}
