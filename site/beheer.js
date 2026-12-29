/**
 * Beheer van projecten.json, rechtstreeks in de GitHub-repository. Na het opslaan publiceert GitHub de site opnieuw.
 * De toegangscode staat alleen in het geheugen: localStorage en sessionStorage zijn gedeeld met andere sites op dit domein.
 */
import { BEREIK, STATUS, el } from "./keuzes.js";

const API = "https://api.github.com/repos/digitaleontwikkeling-ijk/Startpagina-IJK-Digitale-Ontwikkeling/contents/site/projecten.json";
const $ = (id) => document.getElementById(id);
const formulier = $("bewerken");

let token = "";
let sha = "";
let projecten = [];
let huidigId = null; // null = nieuw project
let bezig = false;

for (const [veld, keuzes] of [["bereik", BEREIK], ["status", STATUS]]) {
  $(veld).append(el("option", { value: "", textContent: "Maak een keuze" }), ...Object.entries(keuzes).map(([value, textContent]) => el("option", { value, textContent })));
}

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
  409: "Iemand anders heeft de projecten net gewijzigd. Ververs de pagina, log opnieuw in en probeer het nog eens.",
};

async function github(opties = {}) {
  let r;
  try {
    r = await fetch(API + (opties.method ? "" : "?ref=main"), {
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

async function laden() {
  const bestand = await github();
  sha = bestand.sha;
  projecten = JSON.parse(vanBase64(bestand.content)).projecten;
}

/** Slaat de nieuwe lijst op; de lijst op het scherm verandert pas als dat gelukt is. */
async function opslaan(nieuw, bericht) {
  const antwoord = await github({
    method: "PUT",
    body: JSON.stringify({ message: bericht, branch: "main", sha, content: naarBase64(JSON.stringify({ projecten: nieuw }, null, 2) + "\n") }),
  });
  sha = antwoord.content.sha;
  projecten = nieuw;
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

function toonOverzicht() {
  $("inloggen").hidden = true;
  formulier.hidden = true;
  $("overzicht").hidden = false;
  $("lijst").replaceChildren(...(projecten.length ? projecten.map(regel) : [el("li", { textContent: "Er zijn nog geen projecten." })]));
  $("overzicht-kop").focus();
}

function regel(p) {
  const wijzig = el("button", { type: "button", className: "knop knop--licht", textContent: "Wijzigen", onclick: () => toonFormulier(p) });
  const weg = el("button", { type: "button", className: "knop knop--licht", textContent: "Verwijderen", onclick: () => verwijder(p) });
  wijzig.setAttribute("aria-label", `Wijzigen: ${p.titel}`);
  weg.setAttribute("aria-label", `Verwijderen: ${p.titel}`);
  return el("li", {}, el("div", {}, el("strong", { textContent: p.titel }), el("br"), `${STATUS[p.status]} · ${BEREIK[p.bereik]}`), el("div", { className: "knoppen" }, wijzig, weg));
}

function toonFormulier(p) {
  huidigId = p?.id ?? null;
  meld("");
  formulier.reset();
  for (const veld of formulier.querySelectorAll("[name]")) if (p) veld.value = p[veld.name];
  $("bewerken-kop").textContent = p ? "Project wijzigen" : "Nieuw project";
  $("overzicht").hidden = true;
  formulier.hidden = false;
  $("bewerken-kop").focus();
}

function verwijder(p) {
  if (!confirm(`Weet je zeker dat je "${p.titel}" wilt verwijderen?`)) return;
  uitvoeren(async () => {
    await opslaan(projecten.filter((x) => x.id !== p.id), `Project verwijderd: ${p.titel}`);
    toonOverzicht();
    meld("Verwijderd. Over ongeveer een minuut is het project van de site.");
  });
}

$("inloggen").addEventListener("submit", (e) => {
  e.preventDefault();
  uitvoeren(async () => {
    token = $("token").value.trim();
    await laden();
    $("token").value = "";
    meld("");
    toonOverzicht();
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
    const project = { id: huidigId ?? crypto.randomUUID(), ...velden };
    const nieuw = huidigId ? projecten.map((p) => (p.id === huidigId ? project : p)) : [project, ...projecten];
    await opslaan(nieuw, `Project ${huidigId ? "gewijzigd" : "toegevoegd"}: ${project.titel}`);
    toonOverzicht();
    meld("Opgeslagen. Over ongeveer een minuut staat het op de site.");
  });
});

$("nieuw").addEventListener("click", () => toonFormulier());
$("annuleren").addEventListener("click", () => {
  meld("");
  toonOverzicht();
});
