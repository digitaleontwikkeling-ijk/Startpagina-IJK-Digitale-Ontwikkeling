/** Inspiratie & Kennis: vier rubrieken uit één lijst, met zoeken en filteren. */
import { RUBRIEK, SOORT, el } from "./keuzes.js";
import { laad, tabel } from "./overzicht.js";

// Hier gaat "Ik heb interesse" naartoe.
const INTERESSE_EMAIL = "digitaleontwikkeling@ijk.nl";

const zoek = document.getElementById("zoek");
const resultaat = document.getElementById("resultaat");
const knoppen = [...document.querySelectorAll("[data-kies]")];
let gekozen = "";

function interesse(item) {
  const onderwerp = encodeURIComponent(`Interesse in: ${item.titel}`);
  const tekst = encodeURIComponent(`Hallo,\n\nIk heb interesse in de oplossing "${item.titel}".\n\nMijn team of afdeling:\nWaarvoor ik de oplossing wil gebruiken:\n`);
  return el("a", { className: "knop", href: `mailto:${INTERESSE_EMAIL}?subject=${onderwerp}&body=${tekst}`, textContent: "Ik heb interesse" });
}

const beeld = (item, className) => (item.beeld ? [el("img", { className, src: item.beeld, alt: item.beeld_alt ?? "" })] : []);
const regel = (label, waarde) => (waarde ? [el("p", {}, `${label}: `, el("strong", { textContent: waarde }))] : []);

function link(item) {
  if (!/^https?:\/\//i.test(item.link ?? "")) return [];
  const pijl = el("span", { textContent: "→" });
  pijl.setAttribute("aria-hidden", "true");
  const a = el("a", { className: "knop", href: item.link }, `${item.knoptekst || "Bekijk"} `, pijl);
  if (!item.knoptekst) a.setAttribute("aria-label", `Bekijk ${item.titel}`);
  return [a];
}

/** Blok met beeld. Van een lange tekst staat de eerste alinea er meteen; de rest klapt open. */
function kaart(item) {
  const [begin, ...rest] = item.beschrijving.split(/\n\s*\n/);
  return el("li", {},
    ...beeld(item, "inspiratie__beeld"),
    el("h3", { textContent: item.titel }),
    el("span", { className: "voorbeeld", textContent: SOORT[item.soort] + (item.fictief ? " · fictief voorbeeld" : "") }),
    el("p", { className: "details__tekst", textContent: begin }),
    ...(rest.length ? [el("details", {}, el("summary", { textContent: "Lees meer" }), el("p", { className: "details__tekst", textContent: rest.join("\n\n") }))] : []),
    ...regel("In gebruik bij", item.gebruikt_door),
    ...regel("Contactpersoon", item.contactpersoon),
    ...link(item),
  );
}

const oplossingen = (items) => tabel(items, {
  bijschrift: "Overzicht van oplossingen en praktijkvoorbeelden",
  eersteKolom: "Oplossing",
  kolommen: [
    ["Soort", (o) => SOORT[o.soort]],
    ["In gebruik bij", (o) => o.gebruikt_door || "–"],
  ],
  details: (o) => [
    ...beeld(o, "details__beeld"),
    ...regel("Contactpersoon", o.contactpersoon),
    el("div", { className: "knoppen" }, ...link(o), interesse(o)),
  ],
});

const gewoon = (tekst) => tekst.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Alle zoekwoorden moeten voorkomen. Korte woorden alleen aan het begin van een woord: "AI" vindt anders ook "mail". */
function past(item, woorden) {
  const tekst = gewoon([item.titel, item.beschrijving, SOORT[item.soort], RUBRIEK[item.rubriek], item.gebruikt_door, item.contactpersoon].join(" "));
  const begin = tekst.split(/[^\p{L}\p{N}]+/u);
  return woorden.every((w) => (w.length > 2 ? tekst.includes(w) : begin.some((b) => b.startsWith(w))));
}

function toon(items) {
  const woorden = gewoon(zoek.value).split(/\s+/).filter(Boolean);
  let aantal = 0;
  for (const rubriek of Object.keys(RUBRIEK)) {
    const gevonden = items.filter((i) => i.rubriek === rubriek && past(i, woorden));
    const vak = document.getElementById(rubriek);
    vak.hidden = Boolean(gekozen && gekozen !== rubriek) || (woorden.length > 0 && !gevonden.length);
    if (!vak.hidden) aantal += gevonden.length;
    vak.querySelector(".rubriek__inhoud").replaceChildren(
      !gevonden.length ? el("p", { textContent: "Hier staat nog niets." })
        : rubriek === "oplossingen" ? oplossingen(gevonden)
          : el("ul", { className: "inspiratie" }, ...gevonden.map(kaart)),
    );
  }
  for (const k of knoppen) k.setAttribute("aria-pressed", String(k.dataset.kies === gekozen));
  resultaat.textContent = !aantal && woorden.length ? "Niets gevonden. Probeer een ander woord of kies Alles." : `${aantal} ${aantal === 1 ? "resultaat" : "resultaten"}`;
}

try {
  const items = await laad("inspiratie");
  zoek.addEventListener("input", () => toon(items));
  for (const k of knoppen) k.addEventListener("click", () => {
    gekozen = k.dataset.kies;
    toon(items);
  });
  toon(items);
} catch {
  resultaat.textContent = "De inhoud kan nu niet worden geladen. Probeer het later opnieuw.";
}
