/**
 * Beheer van projecten.json en oplossingen.json, rechtstreeks in de GitHub-repository. Na het opslaan publiceert GitHub
 * de site opnieuw. De toegangscode staat alleen in het geheugen: localStorage en sessionStorage zijn gedeeld met andere
 * sites op dit domein.
 */
import { BEREIK, SOORT, STATUS, el } from "./keuzes.js";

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
  oplossingen: {
    naam: "Oplossing",
    nieuw: "Nieuwe oplossing",
    velden: [
      { id: "titel", label: "Naam van de oplossing" },
      { id: "beschrijving", label: "Beschrijving", lang: true },
      { id: "soort", label: "Soort", keuzes: SOORT },
      { id: "gebruikt_door", label: "In gebruik bij (team of afdeling)" },
      { id: "contactpersoon", label: "Contactpersoon" },
    ],
    kort: (o) => `${SOORT[o.soort]} · ${o.gebruikt_door}`,
  },
};

let token = "";
const gegevens = {}; // per lijst: { sha, items }
let huidig = null; // { lijst, id }; id null = nieuw
let bezig = false;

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

async function github(lijst, opties = {}) {
  let r;
  try {
    r = await fetch(`${API}${lijst}.json${opties.method ? "" : "?ref=main"}`, {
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
  const bestand = await github(lijst);
  gegevens[lijst] = { sha: bestand.sha, items: JSON.parse(vanBase64(bestand.content))[lijst] };
}

/** Slaat de nieuwe lijst op; de lijst op het scherm verandert pas als dat gelukt is. */
async function opslaan(lijst, items, bericht) {
  const antwoord = await github(lijst, {
    method: "PUT",
    body: JSON.stringify({ message: bericht, branch: "main", sha: gegevens[lijst].sha, content: naarBase64(JSON.stringify({ [lijst]: items }, null, 2) + "\n") }),
  });
  gegevens[lijst] = { sha: antwoord.content.sha, items };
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
    $(`lijst-${naam}`).replaceChildren(...(items.length ? items.map((i) => regel(naam, i)) : [el("li", { textContent: `Er zijn nog geen ${naam}.` })]));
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

function veld({ id, label, lang, keuzes }, waarde) {
  const invoer = keuzes
    ? el("select", {}, el("option", { value: "", textContent: "Maak een keuze" }), ...Object.entries(keuzes).map(([value, textContent]) => el("option", { value, textContent })))
    : lang
      ? el("textarea", { rows: 6 })
      : el("input", { type: "text", maxLength: 120 });
  Object.assign(invoer, { id, name: id, required: true, value: waarde ?? "" });
  return el("div", { className: "veld" }, el("label", { htmlFor: id, textContent: label }), invoer);
}

function toonFormulier(lijst, item) {
  huidig = { lijst, id: item?.id ?? null };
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
    toonLijsten(lijst);
    meld("Verwijderd. Over ongeveer een minuut is het van de site.");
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
  const leeg = Object.keys(velden).find((k) => !velden[k]);
  if (leeg) {
    meld("Vul alle velden in.", true);
    return $(leeg).focus();
  }
  uitvoeren(async () => {
    const { lijst, id } = huidig;
    const item = { id: id ?? crypto.randomUUID(), ...velden };
    const { items } = gegevens[lijst];
    await opslaan(lijst, id ? items.map((x) => (x.id === id ? item : x)) : [item, ...items], `${LIJSTEN[lijst].naam} ${id ? "gewijzigd" : "toegevoegd"}: ${item.titel}`);
    toonLijsten(lijst);
    meld("Opgeslagen. Over ongeveer een minuut staat het op de site.");
  });
});

for (const lijst of Object.keys(LIJSTEN)) $(`nieuw-${lijst}`).addEventListener("click", () => toonFormulier(lijst));
$("annuleren").addEventListener("click", () => {
  meld("");
  toonLijsten(huidig.lijst);
});
