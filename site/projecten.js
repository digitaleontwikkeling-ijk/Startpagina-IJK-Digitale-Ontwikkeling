import { BEREIK, STATUS, el } from "./keuzes.js";
import { getal, periodeNaam, verschil } from "./kpi.js";
import { bewaarProject, heeftWijzigingen, laadProjecten, wisWijzigingen } from "./opslag.js";
import { laad, tabel } from "./overzicht.js";
import { projectVelden, veld } from "./velden.js";

const volgorde = Object.keys(STATUS);
const $ = (id) => document.getElementById(id);
const vak = $("projecten");
const formulier = $("bewerken");
const velden = projectVelden(() => projecten);
let projecten = [];
let resultaten = [];
let huidig = {}; // het project in het formulier; zonder id is het nieuw

function meld(tekst, fout = false) {
  $("melding").textContent = tekst;
  $("melding").hidden = !tekst;
  $("melding").classList.toggle("melding--fout", fout);
}

/** Alleen vrijgegeven resultaten: resultaten.json bevat niets anders. */
function resultatenVan(project) {
  const eigen = resultaten.filter((r) => r.project === project.id);
  return el("div", { className: "resultaten" }, el("h2", { textContent: "Resultaten" }),
    ...(eigen.length ? eigen.map((r) => el("div", {},
      el("p", {}, `${r.titel}: `, el("strong", { textContent: getal(r.waarde, r.eenheid) }), ` (${periodeNaam(r.periode)})`,
        ...(r.nulmeting === undefined ? [] : [el("br"), `Nulmeting: ${getal(r.nulmeting, r.eenheid)}, verschil: ${verschil(r.waarde, r.nulmeting, r.eenheid)}`])),
      ...(r.toelichting ? [el("p", { className: "details__tekst", textContent: r.toelichting })] : []),
    )) : [el("p", { textContent: "Er zijn nog geen resultaten gepubliceerd." })]));
}

const meerKnop = (project) => vak.querySelector(`[data-project="${CSS.escape(project.id)}"]`)?.closest(".details").previousElementSibling.querySelector(".meer");

function toonProjecten() {
  projecten.sort((a, b) => volgorde.indexOf(a.status) - volgorde.indexOf(b.status));
  vak.replaceChildren(projecten.length
    ? tabel(projecten, {
      bijschrift: "Overzicht van projecten",
      eersteKolom: "Project",
      kolommen: [
        ["Bereik", (p) => BEREIK[p.bereik]],
        ["Eigenaar business", (p) => p.eigenaar_business],
        ["Status", (p) => STATUS[p.status]],
      ],
      details: (p) => {
        const wijzig = el("button", { type: "button", className: "knop knop--licht", textContent: "Wijzigen", onclick: () => toonFormulier(p) });
        wijzig.setAttribute("aria-label", `Wijzigen: ${p.titel}`);
        wijzig.dataset.project = p.id;
        return [
          ...(p.afdeling ? [el("p", {}, "Afdeling: ", el("strong", { textContent: p.afdeling }))] : []),
          el("p", {}, "Verantwoordelijke vanuit team Digitale Ontwikkeling: ", el("strong", { textContent: p.eigenaar_do })),
          resultatenVan(p),
          wijzig,
        ];
      },
    })
    : el("p", { textContent: "Er staan nog geen projecten in het overzicht." }));
  $("wissen").hidden = !heeftWijzigingen();
}

function toonFormulier(project = {}) {
  huidig = project;
  meld("");
  $("velden").replaceChildren(...velden.map((v) => veld(v, project)));
  $("bewerken-kop").textContent = project.id ? "Project wijzigen" : "Nieuw project";
  $("overzicht").hidden = true;
  formulier.hidden = false;
  $("bewerken-kop").focus();
}

/** Terug naar het overzicht; het project waar je mee bezig was, staat open. */
function sluitFormulier(project) {
  formulier.hidden = true;
  $("overzicht").hidden = false;
  const knop = project.id && meerKnop(project);
  if (!knop) return $("nieuw").focus();
  if (knop.getAttribute("aria-expanded") === "false") knop.click();
  knop.focus();
}

formulier.addEventListener("submit", async (e) => {
  e.preventDefault();
  const invoer = Object.fromEntries([...new FormData(formulier)].map(([k, v]) => [k, v.trim()]));
  const leeg = velden.find((v) => !v.vrij && !invoer[v.id]);
  if (leeg) {
    meld("Vul alle verplichte velden in.", true);
    return $(leeg.id).focus();
  }
  // Wat niet in het formulier staat (zoals het label "Fictief voorbeeld"), blijft bewaard.
  const project = { ...huidig, id: huidig.id ?? crypto.randomUUID(), ...invoer };
  if (!project.afdeling) delete project.afdeling;
  try {
    await bewaarProject(project);
  } catch {
    return meld("Opslaan is niet gelukt. Je browser bewaart geen gegevens voor deze site, bijvoorbeeld door een privévenster.", true);
  }
  projecten = huidig.id ? projecten.map((p) => (p.id === project.id ? project : p)) : [project, ...projecten];
  toonProjecten();
  meld(`"${project.titel}" is opgeslagen in deze browser.`);
  sluitFormulier(project);
});

$("annuleren").addEventListener("click", () => {
  meld("");
  sluitFormulier(huidig);
});
$("nieuw").addEventListener("click", () => toonFormulier());
$("wissen").addEventListener("click", async () => {
  if (!confirm("Weet je zeker dat je al je eigen wijzigingen en toegevoegde projecten wilt wissen?")) return;
  wisWijzigingen();
  projecten = await laadProjecten();
  toonProjecten();
  meld("Je wijzigingen zijn gewist.");
  $("nieuw").focus();
});

try {
  [projecten, resultaten] = await Promise.all([laadProjecten(), laad("resultaten").catch(() => [])]);
  toonProjecten();
  $("nieuw").hidden = false;
} catch {
  vak.replaceChildren(el("p", { textContent: "De projecten kunnen nu niet worden geladen. Probeer het later opnieuw." }));
}
