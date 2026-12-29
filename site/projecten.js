import { BEREIK, STATUS, el } from "./keuzes.js";
import { getal, periodeNaam, verschil } from "./kpi.js";
import { laad, tabel } from "./overzicht.js";

const volgorde = Object.keys(STATUS);
const vak = document.getElementById("projecten");

/** Alleen vrijgegeven resultaten: resultaten.json bevat niets anders. */
function resultatenVan(project, resultaten) {
  const eigen = resultaten.filter((r) => r.project === project.id);
  return el("div", { className: "resultaten" }, el("h2", { textContent: "Resultaten" }),
    ...(eigen.length ? eigen.map((r) => el("div", {},
      el("p", {}, `${r.titel}: `, el("strong", { textContent: getal(r.waarde, r.eenheid) }), ` (${periodeNaam(r.periode)})`,
        ...(r.nulmeting === undefined ? [] : [el("br"), `Nulmeting: ${getal(r.nulmeting, r.eenheid)}, verschil: ${verschil(r.waarde, r.nulmeting, r.eenheid)}`])),
      ...(r.toelichting ? [el("p", { className: "details__tekst", textContent: r.toelichting })] : []),
    )) : [el("p", { textContent: "Er zijn nog geen resultaten gepubliceerd." })]));
}

try {
  const [projecten, resultaten] = await Promise.all([laad("projecten"), laad("resultaten").catch(() => [])]);
  projecten.sort((a, b) => volgorde.indexOf(a.status) - volgorde.indexOf(b.status));
  vak.replaceChildren(projecten.length
    ? tabel(projecten, {
      bijschrift: "Overzicht van projecten",
      eersteKolom: "Project",
      kolommen: [
        ["Bereik", (p) => BEREIK[p.bereik]],
        ["Eigenaar business", (p) => p.eigenaar_business],
        ["Status", (p) => STATUS[p.status]],
      ],
      details: (p) => [
        el("p", {}, "Verantwoordelijke vanuit team Digitale Ontwikkeling: ", el("strong", { textContent: p.eigenaar_do })),
        resultatenVan(p, resultaten),
      ],
    })
    : el("p", { textContent: "Er zijn nog geen projecten gepubliceerd." }));
} catch {
  vak.replaceChildren(el("p", { textContent: "De projecten kunnen nu niet worden geladen. Probeer het later opnieuw." }));
}
