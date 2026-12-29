/** Toont de projecten uit projecten.json in één overzicht, op volgorde van status. "Meer weten?" klapt de details open. */
import { BEREIK, STATUS, el } from "./keuzes.js";

const vak = document.getElementById("projecten");
const KOLOMMEN = ["Project", "Bereik", "Eigenaar business", "Status", "Meer informatie"];

// De rollen staan er expliciet bij: op een smal scherm staan de cellen onder elkaar en vervalt anders de tabelbetekenis.
const cel = (label, ...inhoud) => {
  const td = el("td", { role: "cell" }, ...inhoud);
  td.dataset.label = label;
  return td;
};

function rijen(p, nr) {
  const id = `details-${nr}`;
  const naam = el("th", { scope: "row", role: "rowheader" }, p.titel);
  if (p.fictief) naam.append(" ", el("span", { className: "voorbeeld", textContent: "Fictief voorbeeld" }));

  const details = el("tr", { id, role: "row", className: "details", hidden: true },
    el("td", { role: "cell", colSpan: KOLOMMEN.length },
      el("p", { className: "details__tekst", textContent: p.beschrijving }),
      el("p", {}, "Verantwoordelijke vanuit team Digitale Ontwikkeling: ", el("strong", { textContent: p.eigenaar_do })),
    ),
  );
  const knop = el("button", { type: "button", className: "knop knop--licht meer", textContent: "Meer weten?" });
  knop.setAttribute("aria-label", `Meer weten? ${p.titel}`);
  knop.setAttribute("aria-controls", id);
  knop.setAttribute("aria-expanded", "false");
  knop.addEventListener("click", () => {
    details.hidden = !details.hidden;
    knop.setAttribute("aria-expanded", String(!details.hidden));
  });

  const rij = el("tr", { role: "row" }, naam, cel("Bereik", BEREIK[p.bereik]), cel("Eigenaar business", p.eigenaar_business), cel("Status", STATUS[p.status]), cel("", knop));
  return [rij, details];
}

try {
  const r = await fetch("projecten.json", { cache: "no-cache" });
  if (!r.ok) throw new Error(r.status);
  const volgorde = Object.keys(STATUS);
  const projecten = (await r.json()).projecten.sort((a, b) => volgorde.indexOf(a.status) - volgorde.indexOf(b.status));
  const kop = KOLOMMEN.map((k, i) => el("th", { scope: "col", role: "columnheader" }, i === KOLOMMEN.length - 1 ? el("span", { className: "sr-only", textContent: k }) : k));
  vak.replaceChildren(
    projecten.length
      ? el("table", { role: "table", className: "projecten" },
          el("caption", { className: "sr-only", textContent: "Overzicht van projecten" }),
          el("thead", { role: "rowgroup" }, el("tr", { role: "row" }, ...kop)),
          el("tbody", { role: "rowgroup" }, ...projecten.flatMap(rijen)))
      : el("p", { textContent: "Er zijn nog geen projecten gepubliceerd." }),
  );
} catch {
  vak.replaceChildren(el("p", { textContent: "De projecten kunnen nu niet worden geladen. Probeer het later opnieuw." }));
}
