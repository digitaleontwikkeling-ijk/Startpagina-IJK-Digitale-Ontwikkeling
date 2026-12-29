/** Overzichtstabel voor projecten en oplossingen. "Meer weten?" klapt de details open. */
import { el } from "./keuzes.js";

// De rollen staan er expliciet bij: op een smal scherm staan de cellen onder elkaar en vervalt anders de tabelbetekenis.
const cel = (label, ...inhoud) => {
  const td = el("td", { role: "cell" }, ...inhoud);
  td.dataset.label = label;
  return td;
};

function rijen(item, nr, kolommen, details) {
  const id = `details-${nr}`;
  const naam = el("th", { scope: "row", role: "rowheader" }, item.titel);
  if (item.fictief) naam.append(" ", el("span", { className: "voorbeeld", textContent: "Fictief voorbeeld" }));

  const detailrij = el("tr", { id, role: "row", className: "details", hidden: true },
    el("td", { role: "cell", colSpan: kolommen.length + 2 },
      el("p", { className: "details__tekst", textContent: item.beschrijving }),
      ...details(item),
    ),
  );
  const knop = el("button", { type: "button", className: "knop knop--licht meer", textContent: "Meer weten?" });
  knop.setAttribute("aria-label", `Meer weten? ${item.titel}`);
  knop.setAttribute("aria-controls", id);
  knop.setAttribute("aria-expanded", "false");
  knop.addEventListener("click", () => {
    detailrij.hidden = !detailrij.hidden;
    knop.setAttribute("aria-expanded", String(!detailrij.hidden));
  });
  return [el("tr", { role: "row" }, naam, ...kolommen.map(([label, waarde]) => cel(label, waarde(item))), cel("", knop)), detailrij];
}

/**
 * soort: "projecten" of "oplossingen" (bestandsnaam, sleutel in het bestand en id op de pagina).
 * kolommen: [label, functie(item)]; details: functie(item) die extra elementen geeft.
 */
export async function toonOverzicht({ soort, eersteKolom, kolommen, details, sorteer }) {
  const vak = document.getElementById(soort);
  try {
    const r = await fetch(`${soort}.json`, { cache: "no-cache" });
    if (!r.ok) throw new Error(r.status);
    const items = (await r.json())[soort];
    if (sorteer) items.sort(sorteer);
    if (!items.length) return vak.replaceChildren(el("p", { textContent: `Er zijn nog geen ${soort} gepubliceerd.` }));
    const koppen = [eersteKolom, ...kolommen.map(([label]) => label), el("span", { className: "sr-only", textContent: "Meer informatie" })];
    vak.replaceChildren(
      el("table", { role: "table", className: "overzicht" },
        el("caption", { className: "sr-only", textContent: `Overzicht van ${soort}` }),
        el("thead", { role: "rowgroup" }, el("tr", { role: "row" }, ...koppen.map((k) => el("th", { scope: "col", role: "columnheader" }, k)))),
        el("tbody", { role: "rowgroup" }, ...items.flatMap((item, nr) => rijen(item, nr, kolommen, details)))),
    );
  } catch {
    vak.replaceChildren(el("p", { textContent: `De ${soort} kunnen nu niet worden geladen. Probeer het later opnieuw.` }));
  }
}
