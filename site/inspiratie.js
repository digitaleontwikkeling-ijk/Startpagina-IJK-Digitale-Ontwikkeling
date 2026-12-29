/** Inspiratie & Kennis: een tegel per rubriek, die de items uit die rubriek opent. Zoeken gaat over alles. */
import { RUBRIEK, SOORT, el } from "./keuzes.js";
import { laad } from "./overzicht.js";

// Hier gaat "Ik heb interesse" naartoe.
const INTERESSE_EMAIL = "digitaleontwikkeling@ijk.nl";

const zoek = document.getElementById("zoek");
const resultaat = document.getElementById("resultaat");
const tegels = document.getElementById("tegels");
const terug = document.getElementById("terug");
let items = [];
let gekozen = ""; // de geopende rubriek; staat ook in het adres (#ai), zodat de terugknop en een directe link werken

function interesse(item) {
  const onderwerp = encodeURIComponent(`Interesse in: ${item.titel}`);
  const tekst = encodeURIComponent(`Hallo,\n\nIk heb interesse in de automatisering "${item.titel}".\n\nMijn team of afdeling:\nWaarvoor ik de automatisering wil gebruiken:\n`);
  return el("a", { className: "knop", href: `mailto:${INTERESSE_EMAIL}?subject=${onderwerp}&body=${tekst}`, textContent: "Ik heb interesse" });
}

const beeld = (item) => (item.beeld ? [el("img", { className: "inspiratie__beeld", src: item.beeld, alt: item.beeld_alt ?? "" })] : []);
const regel = (label, waarde) => (waarde ? [el("p", {}, `${label}: `, el("strong", { textContent: waarde }))] : []);

const isLink = (adres) => /^https?:\/\//i.test(adres ?? "");

function link(item) {
  if (!isLink(item.link)) return [];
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
    ...beeld(item),
    el("h3", { textContent: item.titel }),
    el("div", { className: "labels" }, ...[SOORT[item.soort], ...(item.fictief ? ["Fictief voorbeeld"] : [])].map((textContent) => el("span", { className: "voorbeeld", textContent }))),
    el("p", { className: "details__tekst", textContent: begin }),
    ...(rest.length ? [el("details", {}, el("summary", { textContent: "Lees meer" }), el("p", { className: "details__tekst", textContent: rest.join("\n\n") }))] : []),
    ...regel("In gebruik bij", item.gebruikt_door),
    ...regel("Contactpersoon", item.contactpersoon),
    ...link(item),
    ...(item.rubriek === "hubbi" ? [interesse(item)] : []),
  );
}

const gewoon = (tekst) => tekst.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Alle zoekwoorden moeten voorkomen. Korte woorden alleen aan het begin van een woord: "AI" vindt anders ook "mail". */
function past(item, woorden) {
  const tekst = gewoon([item.titel, item.beschrijving, SOORT[item.soort], RUBRIEK[item.rubriek], item.gebruikt_door, item.contactpersoon].join(" "));
  const begin = tekst.split(/[^\p{L}\p{N}]+/u);
  return woorden.every((w) => (w.length > 2 ? tekst.includes(w) : begin.some((b) => b.startsWith(w))));
}

function toon() {
  const woorden = gewoon(zoek.value).split(/\s+/).filter(Boolean);
  let aantal = 0;
  for (const rubriek of Object.keys(RUBRIEK)) {
    const gevonden = items.filter((i) => i.rubriek === rubriek && past(i, woorden));
    const vak = document.getElementById(rubriek);
    vak.hidden = woorden.length ? !gevonden.length : gekozen !== rubriek;
    aantal += gevonden.length;
    vak.querySelector(".rubriek__inhoud").replaceChildren(gevonden.length
      ? el("ul", { className: "inspiratie" }, ...gevonden.map(kaart))
      : el("p", { textContent: "Hier staat nog niets." }));
  }
  tegels.hidden = woorden.length > 0 || gekozen !== "";
  terug.hidden = !tegels.hidden;
  resultaat.textContent = !woorden.length ? "" : aantal ? `${aantal} ${aantal === 1 ? "resultaat" : "resultaten"}` : "Niets gevonden. Probeer een ander woord.";
}

/** Leest de rubriek uit het adres. "Naar de inhoud" (#inhoud) verandert niets aan wat je ziet. */
function kies() {
  const hash = location.hash.slice(1);
  if (hash === "inhoud") return false;
  gekozen = Object.hasOwn(RUBRIEK, hash) ? hash : "";
  return true;
}

function open() {
  if (!kies()) return;
  zoek.value = "";
  toon();
  window.scrollTo(0, 0);
  document.getElementById(gekozen ? `kop-${gekozen}` : "inhoud").focus({ preventScroll: true });
}

try {
  items = await laad("inspiratie");
  // Een tegel met het icoon krijgt het eerste beeld uit zijn rubriek. Een tegel met een vast beeld (HubBI) houdt dat.
  for (const a of tegels.querySelectorAll("a")) {
    const inhoud = items.filter((i) => i.rubriek === a.hash.slice(1));
    const eerste = inhoud.find((i) => i.beeld);
    const img = a.parentElement.querySelector('img[src="tegel.svg"]');
    if (eerste && img) img.src = eerste.beeld;
    // data-direct: staat er maar één item in, dan gaat de tegel meteen naar de link daarvan.
    if ("direct" in a.dataset && inhoud.length === 1 && isLink(inhoud[0].link)) a.href = inhoud[0].link;
  }
  zoek.addEventListener("input", toon);
  window.addEventListener("hashchange", open);
  terug.addEventListener("click", (e) => {
    e.preventDefault();
    history.pushState(null, "", location.pathname);
    open();
  });
  kies();
  toon();
} catch {
  resultaat.textContent = "De inhoud kan nu niet worden geladen. Probeer het later opnieuw.";
}
