import { BEREIK, STATUS, el } from "./keuzes.js";
import { laad, tabel } from "./overzicht.js";

const volgorde = Object.keys(STATUS);
const vak = document.getElementById("projecten");

try {
  const projecten = await laad("projecten");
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
      details: (p) => [el("p", {}, "Verantwoordelijke vanuit team Digitale Ontwikkeling: ", el("strong", { textContent: p.eigenaar_do }))],
    })
    : el("p", { textContent: "Er zijn nog geen projecten gepubliceerd." }));
} catch {
  vak.replaceChildren(el("p", { textContent: "De projecten kunnen nu niet worden geladen. Probeer het later opnieuw." }));
}
