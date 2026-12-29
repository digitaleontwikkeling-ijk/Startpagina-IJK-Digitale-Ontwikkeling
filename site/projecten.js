import { BEREIK, STATUS, el } from "./keuzes.js";
import { toonOverzicht } from "./overzicht.js";

const volgorde = Object.keys(STATUS);

toonOverzicht({
  soort: "projecten",
  eersteKolom: "Project",
  kolommen: [
    ["Bereik", (p) => BEREIK[p.bereik]],
    ["Eigenaar business", (p) => p.eigenaar_business],
    ["Status", (p) => STATUS[p.status]],
  ],
  details: (p) => [el("p", {}, "Verantwoordelijke vanuit team Digitale Ontwikkeling: ", el("strong", { textContent: p.eigenaar_do }))],
  sorteer: (a, b) => volgorde.indexOf(a.status) - volgorde.indexOf(b.status),
});
