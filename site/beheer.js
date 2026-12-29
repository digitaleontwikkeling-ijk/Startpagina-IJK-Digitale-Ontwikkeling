/**
 * Beheer, rechtstreeks in GitHub:
 * - openbaar, in deze repository: projecten.json, inspiratie.json en beelden/. Na het opslaan publiceert GitHub de site.
 * - besloten, in een aparte privé-repository: kpis.json, koppelingen.json en metingen.json (zie kpi.js).
 *   Wie daar geen leesrecht heeft, krijgt de KPI's niet te zien; GitHub bewaakt dat.
 * - resultaten.json is openbaar en wordt afgeleid uit de vrijgegeven meetwaarden; niemand vult het met de hand in.
 * De toegangscode staat alleen in het geheugen: localStorage en sessionStorage zijn gedeeld met andere
 * sites op dit domein.
 */
import { BEREIK, FREQUENTIE, NIVEAU, RICHTING, RUBRIEK, SOORT, STATUS, TELLING, el } from "./keuzes.js";
import { getal, ontbreekt, openbaar, periodeNaam, perioden } from "./kpi.js";
import { toonDashboard } from "./dashboard.js";

const API = "https://api.github.com/repos/digitaleontwikkeling-ijk/";
const SITE = `${API}Startpagina-IJK-Digitale-Ontwikkeling/contents/site/`;
const KPI_REPO = `${API}Startpagina-KPI`;
const $ = (id) => document.getElementById(id);
const formulier = $("bewerken");

/** Per lijst: hoe één item heet, welke velden het heeft en wat er in het overzicht onder de naam staat. */
const LIJSTEN = {
  projecten: {
    naam: "Project",
    nieuw: "Nieuw project",
    velden: [
      { id: "titel", label: "Naam van het project" },
      { id: "beschrijving", label: "Beschrijving", lang: true },
      { id: "bereik", label: "Bereik", keuzes: BEREIK },
      { id: "afdeling", label: "Afdeling", vrij: true, suggesties: () => gegevens.projecten.items.map((p) => p.afdeling) },
      { id: "eigenaar_business", label: "Eigenaar vanuit de businessteams" },
      { id: "eigenaar_do", label: "Verantwoordelijke vanuit team Digitale Ontwikkeling" },
      { id: "status", label: "Status", keuzes: STATUS },
    ],
    kort: (p) => `${STATUS[p.status]} · ${BEREIK[p.bereik]}`,
  },
  inspiratie: {
    naam: "Item",
    nieuw: "Nieuw item",
    velden: [
      { id: "rubriek", label: "Rubriek", keuzes: RUBRIEK },
      { id: "soort", label: "Soort", keuzes: SOORT },
      { id: "titel", label: "Titel" },
      { id: "beschrijving", label: "Beschrijving", lang: true },
      { id: "link", label: "Link (bijvoorbeeld naar een video, training of website)", type: "url", vrij: true },
      { id: "knoptekst", label: "Tekst op de knop van de link", vrij: true },
      { id: "beeld", label: "Beeld", beeld: true, vrij: true },
      { id: "beeld_alt", label: "Tekst die in het beeld staat, voor wie het niet kan zien", vrij: true },
      { id: "gebruikt_door", label: "In gebruik bij (team of afdeling)", vrij: true },
      { id: "contactpersoon", label: "Contactpersoon", vrij: true },
    ],
    kort: (i) => `${RUBRIEK[i.rubriek]} · ${SOORT[i.soort]}`,
    volgorde: (a, b) => Object.keys(RUBRIEK).indexOf(a.rubriek) - Object.keys(RUBRIEK).indexOf(b.rubriek),
  },
  kpis: {
    besloten: true,
    naam: "KPI",
    nieuw: "Nieuwe KPI",
    velden: [
      { id: "titel", label: "Naam van de KPI" },
      { id: "niveau", label: "Wat meet deze KPI?", keuzes: NIVEAU },
      { id: "definitie", label: "Definitie", lang: true, vrij: true },
      { id: "meetmethode", label: "Meetmethode", lang: true, vrij: true },
      { id: "eenheid", label: "Eenheid", uitleg: "Bijvoorbeeld uren, % of €." },
      { id: "bron", label: "Gegevensbron", vrij: true, uitleg: "Bijvoorbeeld AFAS of een eigen telling." },
      { id: "frequentie", label: "Meetfrequentie", keuzes: FREQUENTIE },
      { id: "richting", label: "Wanneer gaat het goed?", keuzes: RICHTING },
      { id: "telling", label: "Hoe komt het teamresultaat tot stand?", keuzes: TELLING, uitleg: "Zo telt niets dubbel. Optelsom: je voert alleen waarden per project in. Apart gemeten: je voert één waarde voor het hele team in, en projectwaarden tellen daar niet bij op." },
      { id: "nulmeting", label: "Nulmeting voor Team DO", type: "number", vrij: true },
      { id: "doel", label: "Doelstelling voor Team DO", type: "number", vrij: true, uitleg: "Voor dezelfde periode als de meting. Meet je per kwartaal, vul dan het doel per kwartaal in." },
      { id: "doel_jaar", label: "Jaar van de doelstelling", type: "number", vrij: true },
    ],
    kort: (k) => `${NIVEAU[k.niveau]}${ontbreekt(k).length ? ` · nog in te vullen: ${ontbreekt(k).join(", ")}` : ""}`,
    volgorde: (a, b) => Object.keys(NIVEAU).indexOf(a.niveau) - Object.keys(NIVEAU).indexOf(b.niveau),
    controle(k) {
      const eigen = gegevens.metingen.items.filter((m) => m.kpi === k.id);
      const oud = gegevens.kpis.items.find((x) => x.id === k.id);
      if (eigen.length && k.frequentie !== oud.frequentie) return "Er zijn al meetwaarden ingevoerd, dus de meetfrequentie kan niet meer veranderen. Verwijder eerst de meetwaarden.";
      if (k.telling === "som" && eigen.some((m) => !m.project)) return "Er zijn al meetwaarden voor het hele team ingevoerd. Verwijder die eerst, anders telt het resultaat dubbel.";
      return "";
    },
  },
  koppelingen: {
    besloten: true,
    naam: "Koppeling",
    nieuw: "KPI aan project koppelen",
    velden: [
      { id: "project", label: "Project", keuzes: (k) => vrij("projecten", "project", { kpi: k.kpi }) },
      { id: "kpi", label: "KPI", keuzes: (k) => vrij("kpis", "kpi", { project: k.project }) },
      { id: "bijdrage", label: "Hoe draagt dit project bij aan de doelstellingen van Team DO?", lang: true, vrij: true },
      { id: "nulmeting", label: "Nulmeting voor dit project", type: "number", vrij: true },
      { id: "doel", label: "Doelstelling voor dit project", type: "number", vrij: true, uitleg: "Voor dezelfde periode als de meting." },
      { id: "doel_jaar", label: "Jaar van de doelstelling", type: "number", vrij: true },
    ],
  },
  metingen: {
    besloten: true,
    naam: "Meetwaarde",
    nieuw: "Nieuwe meetwaarde",
    velden: [
      { id: "periode", label: "Periode", keuzes: (m) => vrijePerioden(m) },
      { id: "waarde", label: "Waarde", type: "number" },
      { id: "toelichting", label: "Toelichting", lang: true, vrij: true, uitleg: "Geef je de meetwaarde vrij, dan is ook deze toelichting openbaar." },
      { id: "vrijgegeven", label: "Vrijgeven: toon dit resultaat op de openbare projectpagina, met de naam van de KPI en de nulmeting van het project", vink: true, vrij: true, alleen: (m) => m.project },
    ],
  },
};
const KPI_LIJSTEN = ["kpis", "koppelingen", "metingen"];

const zoek = (lijst, id) => gegevens[lijst].items.find((x) => x.id === id);

/** Projecten of KPI's die nog niet gekoppeld zijn: zo kan een koppeling niet dubbel bestaan. */
function vrij(lijst, veld, vast) {
  const [[ander, id]] = Object.entries(vast);
  const bezet = gegevens.koppelingen.items.filter((k) => k[ander] === id).map((k) => k[veld]);
  return Object.fromEntries(gegevens[lijst].items.filter((x) => !bezet.includes(x.id)).map((x) => [x.id, x.titel]));
}

/** Perioden zonder meetwaarde, plus de periode van de meetwaarde die je wijzigt. */
function vrijePerioden(m) {
  const bezet = gegevens.metingen.items.filter((x) => x.kpi === m.kpi && x.project === m.project && x.id !== m.id).map((x) => x.periode);
  const keuze = perioden(zoek("kpis", m.kpi).frequentie).filter((p) => !bezet.includes(p));
  if (m.periode && !keuze.includes(m.periode)) keuze.push(m.periode);
  return Object.fromEntries(keuze.map((p) => [`p${p}`, periodeNaam(p)])); // met een letter ervoor: anders zet JavaScript jaartallen op volgorde
}

function naamVan(lijst, item) {
  if (item.titel) return item.titel;
  const plek = [zoek("kpis", item.kpi)?.titel, item.project ? zoek("projecten", item.project)?.titel : "Team DO"].join(" – ");
  return lijst === "metingen" ? `${plek}, ${periodeNaam(item.periode)}` : plek;
}

let token = "";
const gegevens = {}; // per lijst: { sha, items }
let kpiOpen = false; // heeft deze toegangscode leesrecht op de besloten KPI-opslag?
let huidig = null; // { lijst, id, vast, terug }; id null = nieuw, vast = velden die niet in het formulier staan
let bezig = false;
let nieuwBeeld = null; // gekozen in het formulier: { canvas, pad }; pad zodra het is geüpload
const geupload = new Map(); // pad → canvas, want een nieuw beeld staat pas na het publiceren op de site

function meld(tekst, fout = false) {
  $("melding").textContent = tekst;
  $("melding").classList.toggle("melding--fout", fout);
  $("melding").hidden = !tekst;
  if (tekst) $("melding").scrollIntoView({ block: "nearest" });
}

const FOUTEN = {
  401: "Deze toegangscode klopt niet of is verlopen.",
  403: "Deze toegangscode mag hier niet schrijven. Controleer of Contents op Read and write staat.",
  404: "Deze toegangscode heeft geen toegang tot de repository.",
  409: "Iemand anders heeft de gegevens net gewijzigd. Ververs de pagina, log opnieuw in en probeer het nog eens.",
};

async function github(pad, opties = {}) {
  let r;
  try {
    r = await fetch(pad.startsWith(API) ? pad : `${SITE}${pad}${opties.method ? "" : "?ref=main"}`, {
      ...opties,
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
  } catch {
    throw new Error("GitHub is niet bereikbaar. Controleer je internetverbinding.");
  }
  if (!r.ok) throw Object.assign(new Error(FOUTEN[r.status] ?? `GitHub gaf een fout (${r.status}). Probeer het later opnieuw.`), { status: r.status });
  return r.json();
}

const naarBase64 = (tekst) => btoa(Array.from(new TextEncoder().encode(tekst), (b) => String.fromCharCode(b)).join(""));
const vanBase64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

const bestandVan = (lijst) => (KPI_LIJSTEN.includes(lijst) ? `${KPI_REPO}/contents/${lijst}.json` : `${lijst}.json`);

async function laden(lijst) {
  try {
    const bestand = await github(bestandVan(lijst));
    gegevens[lijst] = { sha: bestand.sha, items: JSON.parse(vanBase64(bestand.content))[lijst] };
  } catch (e) {
    // Een KPI-lijst die nog niet bestaat, wordt gemaakt bij de eerste keer opslaan.
    if (e.status !== 404 || !KPI_LIJSTEN.includes(lijst)) throw e;
    gegevens[lijst] = { items: [] };
  }
}

/** Zonder leesrecht op de besloten opslag werkt de rest van het beheer gewoon door. */
async function ladenKpi() {
  try {
    await github(KPI_REPO);
  } catch (e) {
    if (e.status !== 404 && e.status !== 403) throw e;
    kpiOpen = false;
    return;
  }
  await Promise.all(KPI_LIJSTEN.map(laden));
  kpiOpen = true;
}

/** Slaat de nieuwe lijst op; de lijst op het scherm verandert pas als dat gelukt is. */
async function opslaan(lijst, items, bericht) {
  const antwoord = await github(bestandVan(lijst), {
    method: "PUT",
    body: JSON.stringify({ message: bericht, branch: "main", sha: gegevens[lijst].sha, content: naarBase64(JSON.stringify({ [lijst]: items }, null, 2) + "\n") }),
  });
  gegevens[lijst] = { sha: antwoord.content.sha, items };
}

/** Zet de vrijgegeven resultaten op de openbare site, als daar iets in veranderd is. Geeft tekst voor de melding terug. */
async function publiceerResultaten() {
  const nieuw = openbaar({ kpis: gegevens.kpis.items, koppelingen: gegevens.koppelingen.items, metingen: gegevens.metingen.items });
  if (JSON.stringify(nieuw) === JSON.stringify(gegevens.resultaten.items)) return "";
  try {
    await opslaan("resultaten", nieuw, "Vrijgegeven resultaten bijgewerkt");
    return " De openbare projectpagina is over ongeveer een minuut bijgewerkt.";
  } catch (e) {
    return ` Let op: de openbare projectpagina is niet bijgewerkt. ${e.message} Dat gebeurt alsnog als je opnieuw iets opslaat bij de KPI's.`;
  }
}

/** Verkleint een gekozen afbeelding; op de site is een beeld nooit breder dan ongeveer 400 punten. */
async function verklein(bestand) {
  const bron = await createImageBitmap(bestand);
  const schaal = Math.min(1, 800 / bron.width, 800 / bron.height);
  const canvas = el("canvas", { width: Math.round(bron.width * schaal), height: Math.round(bron.height * schaal) });
  canvas.getContext("2d").drawImage(bron, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function uploadBeeld(titel) {
  if (nieuwBeeld.pad) return nieuwBeeld.pad; // al geüpload bij een eerdere poging
  // Een browser die geen WebP kan maken, geeft hier vanzelf PNG.
  const [soort, content] = nieuwBeeld.canvas.toDataURL("image/webp", 0.88).split(",");
  const pad = `beelden/${crypto.randomUUID()}.${soort.includes("webp") ? "webp" : "png"}`;
  await github(pad, { method: "PUT", body: JSON.stringify({ message: `Beeld toegevoegd: ${titel}`, branch: "main", content }) });
  geupload.set(pad, nieuwBeeld.canvas);
  nieuwBeeld.pad = pad;
  return pad;
}

/** Haalt een beeld weg dat geen enkel item meer gebruikt. Geeft een extra melding terug als dat niet lukt. */
async function ruimBeeldOp(pad) {
  if (!pad?.startsWith("beelden/") || gegevens.inspiratie.items.some((i) => i.beeld === pad)) return "";
  try {
    const { sha } = await github(pad);
    await github(pad, { method: "DELETE", body: JSON.stringify({ message: `Beeld verwijderd: ${pad}`, branch: "main", sha }) });
    return "";
  } catch {
    return " Het oude beeld kon niet worden verwijderd en is nog via zijn eigen adres te openen.";
  }
}

/** Voert één actie tegelijk uit en toont een fout als melding. */
async function uitvoeren(actie) {
  if (bezig) return;
  bezig = true;
  meld("Bezig…");
  try {
    await actie();
  } catch (e) {
    meld(e.message, true);
  } finally {
    bezig = false;
  }
}

/** Toont één onderdeel van het beheer en verbergt de rest. */
function toonScherm(tab, scherm = `tab-${tab}`) {
  for (const id of ["inloggen", "bewerken", "tab-projecten", "tab-inspiratie", "tab-kpis", "tab-dashboard", "kpi-dicht", "detail"]) $(id).hidden = id !== scherm;
  $("tabs").hidden = scherm === "bewerken";
  for (const knop of $("tabs").children) {
    if (knop.dataset.tab === tab) knop.setAttribute("aria-current", "page");
    else knop.removeAttribute("aria-current");
  }
}

function toonTab(tab = "projecten") {
  if ((tab === "kpis" || tab === "dashboard") && !kpiOpen) {
    toonScherm(tab, "kpi-dicht");
    return $("kop-dicht").focus();
  }
  toonScherm(tab);
  if (tab === "dashboard") {
    toonDashboard($("dashboard"), Object.fromEntries(["projecten", ...KPI_LIJSTEN].map((l) => [l, gegevens[l].items])));
  } else {
    const { items } = gegevens[tab];
    $(`lijst-${tab}`).replaceChildren(...(items.length ? [...items].sort(LIJSTEN[tab].volgorde ?? (() => 0)).map((i) => regel(tab, i)) : [el("li", { textContent: "Hier staat nog niets." })]));
  }
  $(`kop-${tab}`).focus();
}

function knop(tekst, naam, onclick) {
  const k = el("button", { type: "button", className: "knop knop--licht", textContent: tekst, onclick });
  k.setAttribute("aria-label", `${tekst}: ${naam}`);
  return k;
}

const wijzigKnoppen = (lijst, item, terug) => [
  knop("Wijzigen", naamVan(lijst, item), () => toonFormulier(lijst, item, terug)),
  knop(lijst === "koppelingen" ? "Loskoppelen" : "Verwijderen", naamVan(lijst, item), () => verwijder(lijst, item, terug)),
];

function regel(lijst, item) {
  const detail = lijst === "kpis" ? [knop("Meetwaarden en projecten", item.titel, () => toonDetail("kpi", item.id))]
    : lijst === "projecten" && kpiOpen ? [knop("KPI's", item.titel, () => toonDetail("project", item.id))] : [];
  return el("li", {}, el("div", {}, el("strong", { textContent: item.titel }), el("br"), LIJSTEN[lijst].kort(item)),
    el("div", { className: "knoppen" }, ...detail, ...wijzigKnoppen(lijst, item, () => toonTab(lijst))));
}

/** Eén KPI met alle projecten, of één project met alle KPI's: dezelfde koppelingen, van twee kanten bekeken. */
function toonDetail(soort, id) {
  const terug = () => toonDetail(soort, id);
  const tab = soort === "kpi" ? "kpis" : "projecten";
  const item = zoek(tab, id);
  const metingen = (kpi, project) => {
    const eigen = gegevens.metingen.items.filter((m) => m.kpi === kpi.id && m.project === project).sort((a, b) => (a.periode < b.periode ? 1 : -1));
    const nieuw = kpi.frequentie && kpi.eenheid
      ? knop("Meetwaarde toevoegen", project ? naamVan("koppelingen", { kpi: kpi.id, project }) : "Team DO", () => toonFormulier("metingen", { kpi: kpi.id, project }, terug))
      : el("p", { className: "mist", textContent: "Leg eerst de eenheid en meetfrequentie van deze KPI vast. Daarna kun je meetwaarden invoeren." });
    return [
      el("ul", { className: "beheer__lijst beheer__lijst--klein" }, ...(eigen.length ? eigen.map((m) => el("li", {},
        el("div", {}, `${periodeNaam(m.periode)}: `, el("strong", { textContent: getal(m.waarde, kpi.eenheid) }), ...(m.vrijgegeven ? [" ", el("span", { className: "voorbeeld", textContent: "Vrijgegeven" })] : []), ...(m.toelichting ? [el("br"), m.toelichting] : [])),
        el("div", { className: "knoppen" }, ...wijzigKnoppen("metingen", m, terug)))) : [el("li", { className: "mist", textContent: "Nog geen meetwaarden." })])),
      nieuw,
    ];
  };
  const feit = (naam, waarde, kpi) => `${naam}: ${waarde === undefined ? "nog niet vastgesteld" : getal(waarde, kpi.eenheid)}`;
  const koppelingen = gegevens.koppelingen.items.filter((k) => k[soort] === id && zoek("projecten", k.project) && zoek("kpis", k.kpi));

  $("detail").replaceChildren(
    el("button", { type: "button", className: "terugknop", textContent: soort === "kpi" ? "← Alle KPI's" : "← Alle projecten", onclick: () => toonTab(tab) }),
    el("h2", { id: "kop-detail", tabIndex: -1, textContent: soort === "kpi" ? item.titel : `KPI's bij ${item.titel}` }),
    ...(soort === "kpi" ? [
      el("p", { className: "details__tekst", textContent: item.definitie ?? "Nog geen definitie vastgelegd." }),
      el("section", { className: "koppeling" }, el("h3", { textContent: "Team DO als geheel" }),
        el("p", { textContent: `${feit("Nulmeting", item.nulmeting, item)} · ${feit("Doel", item.doel, item)}` }),
        ...(item.telling === "apart" ? metingen(item, undefined)
          : [el("p", { textContent: item.telling ? "Het teamresultaat is de optelsom van de projecten hieronder. Levert één resultaat voor meerdere projecten iets op? Voer het dan bij één project in, anders telt het dubbel." : "Kies eerst bij Wijzigen hoe het teamresultaat tot stand komt." })])),
    ] : []),
    ...koppelingen.map((k) => {
      const kpi = zoek("kpis", k.kpi);
      return el("section", { className: "koppeling" },
        el("div", { className: "beheer__kop" }, el("h3", { textContent: soort === "kpi" ? zoek("projecten", k.project).titel : kpi.titel }), el("div", { className: "knoppen" }, ...wijzigKnoppen("koppelingen", k, terug))),
        el("p", { textContent: `${feit("Nulmeting", k.nulmeting, kpi)} · ${feit("Doel", k.doel, kpi)}` }),
        ...(k.bijdrage ? [el("p", { className: "details__tekst", textContent: k.bijdrage })] : []),
        ...metingen(kpi, k.project));
    }),
    el("button", { type: "button", className: "knop", textContent: soort === "kpi" ? "Project koppelen" : "KPI koppelen", onclick: () => toonFormulier("koppelingen", { [soort]: id }, terug) }),
  );
  toonScherm(tab, "detail");
  $("kop-detail").focus();
}

function veld({ id, label, uitleg, lang, keuzes, type, vink, vrij, beeld, suggesties }, item) {
  if (beeld) return beeldveld(id, label, item[id]);
  if (vink) return el("div", { className: "veld veld--vink" }, el("label", {}, el("input", { id, name: id, type: "checkbox", checked: Boolean(item[id]) }), ` ${label}`));
  const opties = typeof keuzes === "function" ? keuzes(item) : keuzes;
  const invoer = opties
    ? el("select", {}, el("option", { value: "", textContent: "Maak een keuze" }), ...Object.entries(opties).map(([value, textContent]) => el("option", { value, textContent })))
    : lang
      ? el("textarea", { rows: 6 })
      : el("input", { type: type ?? "text", ...(type === "number" ? { step: "any" } : { maxLength: type === "url" ? 2000 : 120 }) });
  if (type === "url") Object.assign(invoer, { pattern: "https?://.+", placeholder: "https://", title: "Een adres dat begint met https://" });
  Object.assign(invoer, { id, name: id, required: !vrij, value: id === "periode" && item[id] ? `p${item[id]}` : item[id] ?? "" });
  const extra = [];
  if (uitleg) {
    extra.push(el("p", { id: `uitleg-${id}`, className: "veld__uitleg", textContent: uitleg }));
    invoer.setAttribute("aria-describedby", `uitleg-${id}`);
  }
  if (suggesties) {
    extra.push(el("datalist", { id: `suggesties-${id}` }, ...[...new Set(suggesties().filter(Boolean))].map((value) => el("option", { value }))));
    invoer.setAttribute("list", `suggesties-${id}`);
  }
  return el("div", { className: "veld" }, el("label", { htmlFor: id, textContent: label + (vrij ? " (niet verplicht)" : "") }), ...extra, invoer);
}

/** Toont het huidige beeld, met de keuze om een ander te kiezen of het weg te halen. */
function beeldveld(id, label, pad) {
  const voorbeeld = el("div");
  const toon = (canvas) => voorbeeld.replaceChildren(...(canvas ? [canvas] : pad ? [geupload.get(pad) ?? el("img", { src: pad, alt: "Huidig beeld" })] : []));
  const bestand = el("input", { id, type: "file", accept: "image/png,image/jpeg,image/webp" });
  bestand.addEventListener("change", async () => {
    nieuwBeeld = null;
    meld("");
    if (bestand.files[0]) {
      try {
        nieuwBeeld = { canvas: await verklein(bestand.files[0]) };
      } catch {
        bestand.value = "";
        meld("Dit bestand kan niet worden gelezen. Kies een PNG-, JPG- of WebP-afbeelding.", true);
      }
    }
    toon(nieuwBeeld?.canvas);
  });
  toon();
  const weg = pad ? [el("label", { className: "beeldveld__weg" }, el("input", { type: "checkbox", id: "beeld-weg" }), " Beeld weghalen")] : [];
  return el("div", { className: "veld beeldveld" }, el("label", { htmlFor: id, textContent: `${label} (niet verplicht)` }), voorbeeld, bestand, ...weg);
}

/** De velden die in dit formulier horen; een nieuwe koppeling of meetwaarde weet al bij welke KPI of welk project. */
const veldenVan = (lijst, item) => LIJSTEN[lijst].velden.filter((v) => (!v.alleen || v.alleen(item)) && !(lijst === "koppelingen" && item[v.id] && ["kpi", "project"].includes(v.id)));

function toonFormulier(lijst, item = {}, terug = () => toonTab(lijst)) {
  const velden = veldenVan(lijst, item);
  const vast = Object.fromEntries(["kpi", "project"].filter((v) => item[v] && !velden.some((x) => x.id === v)).map((v) => [v, item[v]]));
  huidig = { lijst, id: item.id ?? null, velden, vast, terug };
  nieuwBeeld = null;
  meld("");
  $("velden").replaceChildren(...velden.map((v) => veld(v, item)));
  const plek = lijst === "metingen" ? `: ${naamVan("koppelingen", item)}` : "";
  $("bewerken-kop").textContent = (item.id ? `${LIJSTEN[lijst].naam} wijzigen` : LIJSTEN[lijst].nieuw) + plek;
  $("bewerken-let-op").textContent = LIJSTEN[lijst].besloten
    ? "Dit komt in de besloten KPI-opslag. Alleen meetwaarden die je vrijgeeft, komen op de openbare site."
    : "Let op: alles wat je hier invult, is openbaar te lezen, ook buiten IJK.";
  $("opslaan").textContent = LIJSTEN[lijst].besloten ? "Opslaan" : "Opslaan en publiceren";
  toonScherm(null, "bewerken");
  $("bewerken-kop").focus();
}

function verwijder(lijst, item, terug) {
  // Wat bij een KPI of koppeling hoort, gaat mee.
  const mee = lijst === "kpis" ? (x) => x.kpi === item.id : lijst === "koppelingen" ? (x) => x.kpi === item.kpi && x.project === item.project : () => false;
  const aantal = kpiOpen ? gegevens.metingen.items.filter(mee).length : 0;
  if (lijst === "projecten" && kpiOpen && gegevens.koppelingen.items.some((k) => k.project === item.id)) {
    return meld(`Aan "${item.titel}" zijn nog KPI's gekoppeld. Open KPI's bij dit project en koppel ze eerst los. Zo raken er niet ongemerkt meetwaarden kwijt.`, true);
  }
  if (!confirm(`Weet je zeker dat je "${naamVan(lijst, item)}" wilt ${lijst === "koppelingen" ? "loskoppelen" : "verwijderen"}?${aantal ? ` Er ${aantal === 1 ? "gaat 1 meetwaarde" : `gaan ${aantal} meetwaarden`} mee.` : ""}`)) return;
  uitvoeren(async () => {
    const bericht = `${LIJSTEN[lijst].naam} verwijderd: ${naamVan(lijst, item)}`;
    if (aantal) await opslaan("metingen", gegevens.metingen.items.filter((x) => !mee(x)), bericht);
    if (lijst === "kpis" && gegevens.koppelingen.items.some(mee)) await opslaan("koppelingen", gegevens.koppelingen.items.filter((x) => !mee(x)), bericht);
    await opslaan(lijst, gegevens[lijst].items.filter((x) => x.id !== item.id), bericht);
    const extra = LIJSTEN[lijst].besloten ? await publiceerResultaten() : ` Over ongeveer een minuut is het van de site.${await ruimBeeldOp(item.beeld)}`;
    terug();
    meld(`Verwijderd.${extra}`);
  });
}

$("inloggen").addEventListener("submit", (e) => {
  e.preventDefault();
  uitvoeren(async () => {
    token = $("token").value.trim();
    await Promise.all(["projecten", "inspiratie", "resultaten"].map(laden).concat(ladenKpi()));
    $("token").value = "";
    meld("");
    toonTab();
  });
});

formulier.addEventListener("submit", (e) => {
  e.preventDefault();
  const { lijst, id, vast, terug } = huidig;
  const velden = Object.fromEntries([...new FormData(formulier)].map(([k, v]) => [k, v.trim()]));
  const leeg = huidig.velden.find((v) => !v.vrij && !velden[v.id])?.id;
  if (leeg) {
    meld("Vul alle verplichte velden in.", true);
    return $(leeg).focus();
  }
  uitvoeren(async () => {
    const { items } = gegevens[lijst];
    const oudBeeld = items.find((x) => x.id === id)?.beeld;
    if (nieuwBeeld) velden.beeld = await uploadBeeld(velden.titel);
    else if (oudBeeld && !$("beeld-weg")?.checked) velden.beeld = oudBeeld;
    // Lege velden gaan niet mee in het bestand; een 0 wel, want die staat hier nog als tekst.
    const item = { id: id ?? crypto.randomUUID(), ...vast, ...Object.fromEntries(Object.entries(velden).filter(([, v]) => v)) };
    for (const v of huidig.velden) {
      if (item[v.id] === undefined) continue;
      if (v.type === "number") item[v.id] = Number(item[v.id]);
      if (v.vink) item[v.id] = true;
      if (v.id === "periode") item.periode = item.periode.slice(1);
    }
    const fout = LIJSTEN[lijst].controle?.(item);
    if (fout) throw new Error(fout);
    await opslaan(lijst, id ? items.map((x) => (x.id === id ? item : x)) : [item, ...items], `${LIJSTEN[lijst].naam} ${id ? "gewijzigd" : "toegevoegd"}: ${naamVan(lijst, item)}`);
    const extra = LIJSTEN[lijst].besloten ? await publiceerResultaten() : ` Over ongeveer een minuut staat het op de site.${oudBeeld === item.beeld ? "" : await ruimBeeldOp(oudBeeld)}`;
    terug();
    meld(`Opgeslagen.${extra}`);
  });
});

for (const lijst of ["projecten", "inspiratie", "kpis"]) $(`nieuw-${lijst}`).addEventListener("click", () => toonFormulier(lijst));
for (const k of $("tabs").children) k.addEventListener("click", () => {
  meld("");
  toonTab(k.dataset.tab);
});
$("annuleren").addEventListener("click", () => {
  meld("");
  huidig.terug();
});
