/** Toont de projecten uit projecten.json, gegroepeerd op status. */
import { BEREIK, STATUS, el } from "./keuzes.js";

const vak = document.getElementById("projecten");

function kaart(p) {
  const gegevens = [
    ["Status", STATUS[p.status]],
    ["Bereik", BEREIK[p.bereik]],
    ["Eigenaar business", p.eigenaar_business],
    ["Eigenaar Digitale Ontwikkeling", p.eigenaar_do],
  ];
  return el("li", { className: "project" },
    el("h3", { textContent: p.titel }),
    ...(p.fictief ? [el("p", { className: "project__voorbeeld", textContent: "Fictief voorbeeld" })] : []),
    el("p", { className: "project__tekst", textContent: p.beschrijving }),
    el("dl", {}, ...gegevens.map(([k, v]) => el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: v })))),
  );
}

try {
  const r = await fetch("projecten.json", { cache: "no-cache" });
  if (!r.ok) throw new Error(r.status);
  const { projecten } = await r.json();
  const groepen = Object.entries(STATUS).flatMap(([id, naam]) => {
    const lijst = projecten.filter((p) => p.status === id);
    return lijst.length
      ? [el("section", {}, el("h2", { textContent: `${naam} (${lijst.length})` }), el("ul", { className: "projecten" }, ...lijst.map(kaart)))]
      : [];
  });
  vak.replaceChildren(...(groepen.length ? groepen : [el("p", { textContent: "Er zijn nog geen projecten gepubliceerd." })]));
} catch {
  vak.replaceChildren(el("p", { textContent: "De projecten kunnen nu niet worden geladen. Probeer het later opnieuw." }));
}
