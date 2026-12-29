/**
 * Beheer van projecten.json, inspiratie.json en de map beelden/, rechtstreeks in de GitHub-repository. Na het opslaan publiceert GitHub
 * de site opnieuw. De toegangscode staat alleen in het geheugen: localStorage en sessionStorage zijn gedeeld met andere
 * sites op dit domein.
 */
import { BEREIK, RUBRIEK, SOORT, STATUS, el } from "./keuzes.js";

const API = "https://api.github.com/repos/digitaleontwikkeling-ijk/Startpagina-IJK-Digitale-Ontwikkeling/contents/site/";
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
};

let token = "";
const gegevens = {}; // per lijst: { sha, items }
let huidig = null; // { lijst, id }; id null = nieuw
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
    r = await fetch(`${API}${pad}${opties.method ? "" : "?ref=main"}`, {
      ...opties,
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
  } catch {
    throw new Error("GitHub is niet bereikbaar. Controleer je internetverbinding.");
  }
  if (!r.ok) throw new Error(FOUTEN[r.status] ?? `GitHub gaf een fout (${r.status}). Probeer het later opnieuw.`);
  return r.json();
}

const naarBase64 = (tekst) => btoa(Array.from(new TextEncoder().encode(tekst), (b) => String.fromCharCode(b)).join(""));
const vanBase64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

async function laden(lijst) {
  const bestand = await github(`${lijst}.json`);
  gegevens[lijst] = { sha: bestand.sha, items: JSON.parse(vanBase64(bestand.content))[lijst] };
}

/** Slaat de nieuwe lijst op; de lijst op het scherm verandert pas als dat gelukt is. */
async function opslaan(lijst, items, bericht) {
  const antwoord = await github(`${lijst}.json`, {
    method: "PUT",
    body: JSON.stringify({ message: bericht, branch: "main", sha: gegevens[lijst].sha, content: naarBase64(JSON.stringify({ [lijst]: items }, null, 2) + "\n") }),
  });
  gegevens[lijst] = { sha: antwoord.content.sha, items };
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

function toonLijsten(lijst = "projecten") {
  $("inloggen").hidden = true;
  formulier.hidden = true;
  $("overzicht").hidden = false;
  for (const [naam, { items }] of Object.entries(gegevens)) {
    $(`lijst-${naam}`).replaceChildren(...(items.length ? [...items].sort(LIJSTEN[naam].volgorde ?? (() => 0)).map((i) => regel(naam, i)) : [el("li", { textContent: "Hier staat nog niets." })]));
  }
  $(`kop-${lijst}`).focus();
}

function regel(lijst, item) {
  const wijzig = el("button", { type: "button", className: "knop knop--licht", textContent: "Wijzigen", onclick: () => toonFormulier(lijst, item) });
  const weg = el("button", { type: "button", className: "knop knop--licht", textContent: "Verwijderen", onclick: () => verwijder(lijst, item) });
  wijzig.setAttribute("aria-label", `Wijzigen: ${item.titel}`);
  weg.setAttribute("aria-label", `Verwijderen: ${item.titel}`);
  return el("li", {}, el("div", {}, el("strong", { textContent: item.titel }), el("br"), LIJSTEN[lijst].kort(item)), el("div", { className: "knoppen" }, wijzig, weg));
}

function veld({ id, label, lang, keuzes, type, vrij, beeld }, waarde) {
  if (beeld) return beeldveld(id, label, waarde);
  const invoer = keuzes
    ? el("select", {}, el("option", { value: "", textContent: "Maak een keuze" }), ...Object.entries(keuzes).map(([value, textContent]) => el("option", { value, textContent })))
    : lang
      ? el("textarea", { rows: 6 })
      : el("input", { type: type ?? "text", maxLength: type === "url" ? 2000 : 120 });
  if (type === "url") Object.assign(invoer, { pattern: "https?://.+", placeholder: "https://", title: "Een adres dat begint met https://" });
  Object.assign(invoer, { id, name: id, required: !vrij, value: waarde ?? "" });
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

function toonFormulier(lijst, item) {
  huidig = { lijst, id: item?.id ?? null };
  nieuwBeeld = null;
  meld("");
  $("velden").replaceChildren(...LIJSTEN[lijst].velden.map((v) => veld(v, item?.[v.id])));
  $("bewerken-kop").textContent = item ? `${LIJSTEN[lijst].naam} wijzigen` : LIJSTEN[lijst].nieuw;
  $("overzicht").hidden = true;
  formulier.hidden = false;
  $("bewerken-kop").focus();
}

function verwijder(lijst, item) {
  if (!confirm(`Weet je zeker dat je "${item.titel}" wilt verwijderen?`)) return;
  uitvoeren(async () => {
    await opslaan(lijst, gegevens[lijst].items.filter((x) => x.id !== item.id), `${LIJSTEN[lijst].naam} verwijderd: ${item.titel}`);
    const extra = await ruimBeeldOp(item.beeld);
    toonLijsten(lijst);
    meld(`Verwijderd. Over ongeveer een minuut is het van de site.${extra}`);
  });
}

$("inloggen").addEventListener("submit", (e) => {
  e.preventDefault();
  uitvoeren(async () => {
    token = $("token").value.trim();
    await Promise.all(Object.keys(LIJSTEN).map(laden));
    $("token").value = "";
    meld("");
    toonLijsten();
  });
});

formulier.addEventListener("submit", (e) => {
  e.preventDefault();
  const velden = Object.fromEntries([...new FormData(formulier)].map(([k, v]) => [k, v.trim()]));
  const leeg = LIJSTEN[huidig.lijst].velden.find((v) => !v.vrij && !velden[v.id])?.id;
  if (leeg) {
    meld("Vul alle verplichte velden in.", true);
    return $(leeg).focus();
  }
  uitvoeren(async () => {
    const { lijst, id } = huidig;
    const { items } = gegevens[lijst];
    const oudBeeld = items.find((x) => x.id === id)?.beeld;
    if (nieuwBeeld) velden.beeld = await uploadBeeld(velden.titel);
    else if (oudBeeld && !$("beeld-weg")?.checked) velden.beeld = oudBeeld;
    // Lege velden gaan niet mee in het bestand.
    const item = { id: id ?? crypto.randomUUID(), ...Object.fromEntries(Object.entries(velden).filter(([, v]) => v)) };
    await opslaan(lijst, id ? items.map((x) => (x.id === id ? item : x)) : [item, ...items], `${LIJSTEN[lijst].naam} ${id ? "gewijzigd" : "toegevoegd"}: ${item.titel}`);
    const extra = oudBeeld === item.beeld ? "" : await ruimBeeldOp(oudBeeld);
    toonLijsten(lijst);
    meld(`Opgeslagen. Over ongeveer een minuut staat het op de site.${extra}`);
  });
});

for (const lijst of Object.keys(LIJSTEN)) $(`nieuw-${lijst}`).addEventListener("click", () => toonFormulier(lijst));
$("annuleren").addEventListener("click", () => {
  meld("");
  toonLijsten(huidig.lijst);
});
