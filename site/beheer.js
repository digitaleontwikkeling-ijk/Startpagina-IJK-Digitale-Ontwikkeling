/**
 * Beheer, rechtstreeks in GitHub:
 * - openbaar, in deze repository: projecten.json, bereiken.json, inspiratie.json en beelden/. Na het opslaan publiceert GitHub de site.
 * - besloten, in een aparte privé-repository: kpis.json en cijfers.json (zie kpi.js).
 *   Wie daar geen leesrecht heeft, krijgt de KPI's niet te zien; GitHub bewaakt dat.
 * - resultaten.json is openbaar en wordt afgeleid uit de vrijgegeven cijfers; niemand vult het met de hand in.
 * De toegangscode staat alleen in het geheugen: localStorage en sessionStorage zijn gedeeld met andere
 * sites op dit domein.
 */
import { RUBRIEK, SOORT, STATUS, el } from "./keuzes.js";
import { JAAR, KOLOMMEN, KWARTALEN, hoortBij, naamVan, openbaar, optelsom, procent, getal, rij, zonderKwartaal } from "./kpi.js";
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
      { id: "bereik", label: "Bereik", keuzes: () => Object.fromEntries(gegevens.bereiken.items.map((b) => [b.id, b.titel])) },
      { id: "eigenaar_business", label: "Eigenaar vanuit de businessteams" },
      { id: "eigenaar_do", label: "Verantwoordelijke vanuit team Digitale Ontwikkeling" },
      { id: "status", label: "Status", keuzes: STATUS },
      { id: "afgerond_in", label: "Afgerond in", bij: ["status", "afgerond"], keuzes: () => ({ eerder: `Voor ${JAAR}`, ...Object.fromEntries(KWARTALEN.map((k) => [`${JAAR}-${k}`, KOLOMMEN[k]])) }) },
    ],
    kort: (p) => `${STATUS[p.status]} · ${bereikVan(p)?.titel ?? "bereik nog kiezen"}${zonderKwartaal([p]).length ? " · nog invullen in welk kwartaal afgerond" : ""}`,
  },
  bereiken: {
    naam: "Bereik",
    nieuw: "Nieuw bereik",
    velden: [
      { id: "titel", label: "Naam van de afdeling of het onderdeel" },
      { id: "outsourcing", label: "Valt onder Outsourcing. Bij projecten met dit bereik vul je dan ook de verwerkingen per FTE in.", vink: true, vrij: true },
    ],
    kort: (b) => {
      const aantal = projectenMet(b).length;
      return `${aantal} ${aantal === 1 ? "project" : "projecten"}${b.outsourcing ? " · valt onder Outsourcing" : ""}`;
    },
    controle: (b) => (gegevens.bereiken.items.some((x) => x.id !== b.id && x.titel.toLowerCase() === b.titel.toLowerCase()) ? `"${b.titel}" staat al in de lijst.` : ""),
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
};
const KPI_LIJSTEN = ["kpis", "cijfers"];

const bereikVan = (project) => gegevens.bereiken.items.find((b) => b.id === project.bereik);
const projectenMet = (bereik) => gegevens.projecten.items.filter((p) => p.bereik === bereik.id);
/** Het project met de gegevens van zijn bereik erbij, zoals kpi.js en dashboard.js het nodig hebben. */
const metBereik = (project) => ({ ...project, bereikNaam: bereikVan(project)?.titel, outsourcing: bereikVan(project)?.outsourcing });

let token = "";
const gegevens = {}; // per lijst: { sha, items }
let kpiOpen = false; // heeft deze toegangscode leesrecht op de besloten KPI-opslag?
let huidig = null; // { lijst, id }; id null = nieuw
let huidigCijfers = null; // { project, posten, kolommen }; project undefined = heel IJK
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
  if (!kpiOpen) return "";
  const nieuw = openbaar({ kpis: gegevens.kpis.items, projecten: gegevens.projecten.items.map(metBereik), cijfers: gegevens.cijfers.items });
  if (JSON.stringify(nieuw) === JSON.stringify(gegevens.resultaten.items)) return "";
  try {
    await opslaan("resultaten", nieuw, "Vrijgegeven resultaten bijgewerkt");
    return " De resultaten op de openbare projectpagina zijn over ongeveer een minuut bijgewerkt.";
  } catch (e) {
    return ` Let op: de openbare projectpagina is niet bijgewerkt. ${e.message} Dat gebeurt alsnog als je opnieuw cijfers opslaat.`;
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
  for (const id of ["inloggen", "bewerken", "tab-start", "tab-projecten", "tab-bereiken", "tab-inspiratie", "tab-kpis", "kpi-dicht", "cijfers"]) $(id).hidden = id !== scherm;
  $("naar-start").hidden = !tab || tab === "start";
  $("tabs").hidden = !tab || tab === "start" || tab === "inspiratie"; // de tabbladen horen bij Projecten
  for (const knop of $("tabs").children) {
    if (knop.dataset.tab === tab) knop.setAttribute("aria-current", "page");
    else knop.removeAttribute("aria-current");
  }
}

/** Na het inloggen begin je op "start": de keuze tussen Projecten en Inspiratie & Kennis. */
function toonTab(tab = "start") {
  if (tab === "kpis" && !kpiOpen) {
    toonScherm(tab, "kpi-dicht");
    return $("kop-dicht").focus();
  }
  toonScherm(tab);
  if (tab === "kpis") {
    toonDashboard($("dashboard"), {
      projecten: gegevens.projecten.items.map(metBereik), bereiken: gegevens.bereiken.items, kpis: gegevens.kpis.items, cijfers: gegevens.cijfers.items,
    }, toonCijfers);
  } else if (tab !== "start") {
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

function regel(lijst, item) {
  return el("li", {}, el("div", {}, el("strong", { textContent: item.titel }), el("br"), LIJSTEN[lijst].kort(item)),
    el("div", { className: "knoppen" },
      ...(lijst === "projecten" && kpiOpen ? [knop("Cijfers invullen", item.titel, () => toonCijfers({ project: metBereik(item) }))] : []),
      knop("Wijzigen", item.titel, () => toonFormulier(lijst, item)),
      knop("Verwijderen", item.titel, () => verwijder(lijst, item))));
}

/** Eén scherm met alle cijfers van een project, of van een KPI die voor heel IJK geldt. */
function toonCijfers({ project, kpi }) {
  const terug = $("tab-projecten").hidden ? "kpis" : "projecten";
  const groepen = project
    ? gegevens.kpis.items.filter((k) => hoortBij(k, project)).map((k) => ({
      titel: naamVan(k),
      posten: k.posten ? [...k.posten, { id: "fte", label: "Aantal FTE", uitleg: "Het gemiddelde aantal FTE dat dit werk doet. Hiermee berekenen we het aantal verwerkingen per FTE. Vul dit per periode in; dit wordt niet opgeteld." }] : [{ id: k.id, label: k.eenheid }],
    }))
    : [{ titel: naamVan(kpi), posten: [{ id: kpi.id, label: kpi.eenheid }] }];
  // Afgeronde projecten worden vanzelf per kwartaal geteld; daar vul je alleen de nulmeting en het doel in.
  const kolommen = kpi?.meting === "afgerond" ? ["nulmeting", "doel"] : Object.keys(KOLOMMEN);
  const posten = groepen.flatMap((g) => g.posten);
  huidigCijfers = { project: project?.id, naam: project?.titel ?? kpi.titel, posten, kolommen, terug };
  meld("");
  $("cijfers-kop").textContent = project ? `Cijfers van ${project.titel}` : "Cijfers voor heel IJK";
  $("cijfers-uitleg").textContent = project
    ? `Bereik: ${project.bereikNaam ?? "nog niet gekozen"}. Vul per kwartaal alleen in wat er in dat kwartaal bij kwam. De kwartalen worden opgeteld.`
    : kpi.meting === "afgerond" ? "De kwartalen tellen vanzelf: bij een project met de status Afgerond kies je in welk kwartaal het klaar was." : "Vul per kwartaal alleen in wat er in dat kwartaal bij kwam. De kwartalen worden opgeteld.";
  $("cijfers-velden").replaceChildren(...groepen.map((g) => el("section", { className: "cijfers__kpi" }, el("h3", { textContent: g.titel }), ...g.posten.map((post) => {
    const oud = rij(gegevens.cijfers.items, project?.id, post.id);
    return el("fieldset", {}, el("legend", { textContent: post.label[0].toUpperCase() + post.label.slice(1) }), ...(post.uitleg ? [el("p", { className: "veld__uitleg", textContent: post.uitleg })] : []),
      el("div", { className: "cijfers__rij" }, ...kolommen.map((k) => {
        const id = `${post.id}.${k}`;
        return el("div", { className: "veld" }, el("label", { htmlFor: id, textContent: KOLOMMEN[k] }), el("input", { id, name: id, type: "number", min: 0, step: "any", value: oud[k] ?? "" }));
      })),
      ...(post.id === "fte" || !kolommen.includes("q1") ? [] : [el("p", { className: "cijfers__totaal", id: `${post.id}.totaal` })]));
  }))));
  toonTotalen();
  $("cijfers-vrij").hidden = !project;
  $("vrijgegeven").checked = Boolean(project && gegevens.cijfers.items.some((r) => r.jaar === JAAR && r.project === project.id && r.vrijgegeven));
  toonScherm(null, "cijfers");
  $("cijfers-kop").focus();
}

/** Telt mee terwijl je typt: de optelsom van de kwartalen en hoe die zich verhoudt tot het doel. */
function toonTotalen() {
  for (const { id } of huidigCijfers.posten) {
    const regel = $(`${id}.totaal`);
    if (!regel) continue;
    const r = Object.fromEntries(huidigCijfers.kolommen.map((k) => [k, $(`${id}.${k}`).value]).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)]));
    const totaal = optelsom(r);
    const deel = procent(totaal, r.doel);
    regel.textContent = `Totaal ${JAAR}: ${totaal === undefined ? "nog niets ingevuld" : getal(totaal)}${deel === undefined ? "" : ` · ${deel}% van het doel van ${getal(r.doel)}`}`;
  }
}

/** Een veld met `bij` hoort alleen bij een bepaalde keuze in een ander veld, zoals "Afgerond in" bij de status Afgerond. */
function toonBij(velden) {
  for (const { id, bij } of velden.filter((v) => v.bij)) {
    const toon = $(bij[0]).value === bij[1];
    $(id).closest(".veld").hidden = !toon;
    $(id).disabled = !toon; // dan gaat het niet mee bij het opslaan en is het niet verplicht
  }
}

function veld({ id, label, lang, keuzes, type, vrij, beeld, vink }, item) {
  if (beeld) return beeldveld(id, label, item[id]);
  if (vink) return el("div", { className: "veld veld--vink" }, el("label", {}, el("input", { id, name: id, type: "checkbox", checked: Boolean(item[id]) }), ` ${label}`));
  const opties = typeof keuzes === "function" ? keuzes() : keuzes;
  const invoer = opties
    ? el("select", {}, el("option", { value: "", textContent: "Maak een keuze" }), ...Object.entries(opties).map(([value, textContent]) => el("option", { value, textContent })))
    : lang
      ? el("textarea", { rows: 6 })
      : el("input", { type: type ?? "text", maxLength: type === "url" ? 2000 : 120 });
  if (type === "url") Object.assign(invoer, { pattern: "https?://.+", placeholder: "https://", title: "Een adres dat begint met https://" });
  Object.assign(invoer, { id, name: id, required: !vrij, value: item[id] ?? "" });
  return el("div", { className: "veld" }, el("label", { htmlFor: id, textContent: label + (vrij ? " (niet verplicht)" : "") }), invoer);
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

function toonFormulier(lijst, item = {}) {
  huidig = { lijst, id: item.id ?? null };
  nieuwBeeld = null;
  meld("");
  $("velden").replaceChildren(...LIJSTEN[lijst].velden.map((v) => veld(v, item)));
  toonBij(LIJSTEN[lijst].velden);
  $("bewerken-kop").textContent = item.id ? `${LIJSTEN[lijst].naam} wijzigen` : LIJSTEN[lijst].nieuw;
  toonScherm(null, "bewerken");
  $("bewerken-kop").focus();
}

function verwijder(lijst, item) {
  if (lijst === "bereiken" && projectenMet(item).length) {
    return meld(`"${item.titel}" is nog in gebruik bij: ${projectenMet(item).map((p) => p.titel).join(", ")}. Geef die projecten eerst een ander bereik.`, true);
  }
  const metCijfers = lijst === "projecten" && kpiOpen && gegevens.cijfers.items.some((r) => r.project === item.id);
  if (!confirm(`Weet je zeker dat je "${item.titel}" wilt verwijderen?${metCijfers ? " De ingevulde cijfers van dit project gaan ook weg." : ""}`)) return;
  uitvoeren(async () => {
    const bericht = `${LIJSTEN[lijst].naam} verwijderd: ${item.titel}`;
    await opslaan(lijst, gegevens[lijst].items.filter((x) => x.id !== item.id), bericht);
    toonTab(lijst);
    // Lukt dit niet, dan blijven er cijfers achter zonder project; die tellen nergens in mee.
    if (metCijfers) await opslaan("cijfers", gegevens.cijfers.items.filter((r) => r.project !== item.id), bericht);
    if (lijst === "projecten") await publiceerResultaten();
    meld(`Verwijderd. Over ongeveer een minuut is het van de site.${await ruimBeeldOp(item.beeld)}`);
  });
}

$("inloggen").addEventListener("submit", (e) => {
  e.preventDefault();
  uitvoeren(async () => {
    token = $("token").value.trim();
    await Promise.all(["projecten", "bereiken", "inspiratie", "resultaten"].map(laden).concat(ladenKpi()));
    $("token").value = "";
    meld("");
    toonTab();
  });
});

formulier.addEventListener("submit", (e) => {
  e.preventDefault();
  const { lijst, id } = huidig;
  const velden = Object.fromEntries([...new FormData(formulier)].map(([k, v]) => [k, v.trim()]));
  const leeg = LIJSTEN[lijst].velden.find((v) => !v.vrij && !$(v.id).disabled && !velden[v.id])?.id;
  if (leeg) {
    meld("Vul alle verplichte velden in.", true);
    return $(leeg).focus();
  }
  uitvoeren(async () => {
    const { items } = gegevens[lijst];
    const oudBeeld = items.find((x) => x.id === id)?.beeld;
    if (nieuwBeeld) velden.beeld = await uploadBeeld(velden.titel);
    else if (oudBeeld && !$("beeld-weg")?.checked) velden.beeld = oudBeeld;
    const item = { id: id ?? crypto.randomUUID(), ...Object.fromEntries(Object.entries(velden).filter(([, v]) => v)) };
    for (const v of LIJSTEN[lijst].velden) if (v.vink && item[v.id]) item[v.id] = true;
    const fout = LIJSTEN[lijst].controle?.(item);
    if (fout) throw new Error(fout);
    await opslaan(lijst, id ? items.map((x) => (x.id === id ? item : x)) : lijst === "bereiken" ? [...items, item] : [item, ...items], `${LIJSTEN[lijst].naam} ${id ? "gewijzigd" : "toegevoegd"}: ${item.titel}`);
    // Een ander bereik kan betekenen dat er een KPI bij komt of wegvalt.
    if (lijst !== "inspiratie") await publiceerResultaten();
    const extra = oudBeeld === item.beeld ? "" : await ruimBeeldOp(oudBeeld);
    toonTab(lijst);
    meld(`Opgeslagen. Over ongeveer een minuut staat het op de site.${extra}`);
  });
});

$("cijfers").addEventListener("input", toonTotalen);
formulier.addEventListener("change", () => toonBij(LIJSTEN[huidig.lijst].velden));

$("cijfers").addEventListener("submit", (e) => {
  e.preventDefault();
  const { project, naam, posten, kolommen, terug } = huidigCijfers;
  const invoer = new FormData($("cijfers"));
  const vrijgegeven = project !== undefined && $("vrijgegeven").checked;
  uitvoeren(async () => {
    const { items } = gegevens.cijfers;
    const hier = (r) => r.jaar === JAAR && r.project === project;
    const nieuw = posten.map((post) => ({
      jaar: JAAR, ...(project === undefined ? {} : { project }), post: post.id,
      ...Object.fromEntries(kolommen.map((k) => [k, invoer.get(`${post.id}.${k}`)]).filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)])),
    })).filter((r) => kolommen.some((k) => r[k] !== undefined));
    // Cijfers die nu niet in beeld zijn, bijvoorbeeld na een ander bereik, blijven bewaard.
    const rest = items.filter((r) => !(hier(r) && posten.some((p) => p.id === r.post)));
    const alles = [...rest, ...nieuw].map(({ vrijgegeven: oud, ...r }) => ({ ...r, ...((hier(r) ? vrijgegeven : oud) ? { vrijgegeven: true } : {}) }));
    if (vrijgegeven && !nieuw.some((r) => KWARTALEN.some((k) => r[k] !== undefined))) throw new Error(`Vul eerst een kwartaal van ${JAAR} in. Zonder resultaat is er niets om op de projectpagina te tonen.`);
    await opslaan("cijfers", alles, `Cijfers bijgewerkt: ${naam}`);
    const extra = await publiceerResultaten();
    toonTab(terug);
    meld(`Opgeslagen.${extra}`);
  });
});

for (const lijst of ["projecten", "bereiken", "inspiratie"]) $(`nieuw-${lijst}`).addEventListener("click", () => toonFormulier(lijst));
for (const k of document.querySelectorAll("[data-tab], [data-open], #naar-start")) k.addEventListener("click", () => {
  meld("");
  toonTab(k.dataset.tab ?? k.dataset.open);
});
$("annuleren").addEventListener("click", () => {
  meld("");
  toonTab(huidig.lijst);
});
$("cijfers-annuleren").addEventListener("click", () => {
  meld("");
  toonTab(huidigCijfers.terug);
});
