/** Het KPI-overzicht: alleen binnen het beheer, want de gegevens zijn besloten. */
import { NIVEAU, STATUS, el } from "./keuzes.js";
import { JAAR, KOLOMMEN, getal, hoortBij, naamVan, perPost, stand, zonderKwartaal } from "./kpi.js";
import { grafiek } from "./grafiek.js";

const UITLEG = {
  afgerond: "Telt vanzelf: afgeronde projecten, per kwartaal",
  projecten: "Optelsom van alle projecten",
  los: "IJK-breed, los van projecten",
  per_fte: "Alleen projecten voor Outsourcing",
};
let bereik = ""; // het gekozen filter

const mist = (tekst) => el("span", { className: "mist", textContent: tekst });
const deel = ({ gemeten, verwacht }) => (gemeten < verwacht ? ` (${gemeten} van ${verwacht} projecten)` : "");
const feit = (kol) => (kol.waarde === undefined ? "–" : getal(kol.waarde) + deel(kol));
const knop = (tekst, naam, onclick) => {
  const k = el("button", { type: "button", className: "knop knop--licht", textContent: tekst, onclick });
  k.setAttribute("aria-label", `${tekst}: ${naam}`);
  return k;
};

/** "115% van het doel", met een vinkje als het doel is gehaald. */
const oordeel = (procent) => (procent === undefined ? "" : `${procent >= 100 ? "✓ Doel behaald: " : ""}${procent}% van het doel`);

function kaart(kpi, { projecten, cijfers }, invullen) {
  const s = stand(kpi, projecten, cijfers);
  const eigen = kpi.meting === "afgerond" || kpi.meting === "los"; // nulmeting en doel gelden voor heel IJK
  const alleenKwartalen = eigen && bereik;
  const open = kpi.meting === "afgerond" ? zonderKwartaal(projecten) : [];
  const rijen = Object.keys(KOLOMMEN).filter((k) => !alleenKwartalen || k.startsWith("q")).map((k) => [KOLOMMEN[k], feit(s.kolommen[k])]);
  // Zoals je het leest: nulmeting, de vier kwartalen, het totaal en dan het doel.
  if (!alleenKwartalen) rijen.push(...rijen.splice(1, 1));
  rijen.splice(alleenKwartalen ? rijen.length : -1, 0, [`Totaal ${JAAR}`, el("strong", {}, s.waarde === undefined ? "–" : getal(s.waarde))]);
  return el("li", {},
    el("h3", { textContent: naamVan(kpi) }),
    el("p", { className: "kpi__bereik", textContent: `${NIVEAU[kpi.niveau]} · ${UITLEG[kpi.meting]}` }),
    el("p", { className: "kpi__waarde" }, s.waarde === undefined ? mist("Nog geen cijfers") : getal(s.waarde, kpi.eenheid)),
    ...(!alleenKwartalen && s.procent !== undefined ? [el("span", { className: "voorbeeld", textContent: oordeel(s.procent) })] : []),
    ...(!alleenKwartalen && s.waarde !== undefined && s.zonderDoel ? [el("p", { className: "kpi__bereik" }, mist(eigen ? "Vul het doel in om te kunnen vergelijken." : "Niet overal waar een resultaat staat, is ook een doel ingevuld. Daarom vergelijken we het totaal nog niet met het doel."))] : []),
    ...(open.length ? [el("p", { className: "kpi__bereik" }, mist(`Telt nog niet mee, want het kwartaal ontbreekt: ${open.map((p) => p.titel).join(", ")}. Vul dit in bij Projecten, onder Wijzigen.`))] : []),
    el("dl", {}, ...rijen.flatMap(([naam, waarde]) => [el("dt", { textContent: naam }), el("dd", {}, waarde)])),
    ...(s.fte ? [el("p", {}, "Per FTE: ", s.fte.waarde === undefined ? mist(s.waarde === undefined ? "nog niet ingevuld" : "vul bij het project per kwartaal ook het aantal FTE in")
      : [["nulmeting", s.fte.nulmeting], ["totaal", s.fte.waarde], ["doel", s.fte.doel]].filter(([, v]) => v !== undefined).map(([naam, v]) => `${naam} ${getal(v)}`).join(", "))] : []),
    ...(s.reeks.length ? [grafiek(kpi.titel, s.reeks.map((p) => ({ ...p, periode: `${JAAR}-Q${p.k[1]}` })), alleenKwartalen ? { eenheid: kpi.eenheid } : { nulmeting: s.kolommen.nulmeting.waarde, doel: s.kolommen.doel.waarde, eenheid: kpi.eenheid })] : []),
    ...(kpi.posten ? [el("details", {}, el("summary", { textContent: "Per soort verwerking" }), el("ul", {}, ...perPost(kpi, projecten, cijfers).map((p) => el("li", {}, `${p.label}: `, samenvatting(p)))))] : []),
    ...(eigen && !bereik ? [knop("Invullen", kpi.titel, () => invullen({ kpi }))] : []),
  );
}

/** In één regel: nulmeting, totaal en doel. */
function samenvatting(s) {
  const delen = [["nulmeting", s.kolommen.nulmeting.waarde], [`totaal ${JAAR}`, s.waarde], ["doel", s.kolommen.doel.waarde]].filter(([, v]) => v !== undefined).map(([naam, v]) => `${naam} ${getal(v)}`);
  return delen.length ? delen.join(", ") + (s.procent === undefined ? "" : ` (${oordeel(s.procent)})`) : mist("nog niet ingevuld");
}

function projectRegel(project, { kpis, cijfers }, invullen) {
  const regels = kpis.filter((k) => hoortBij(k, project)).map((kpi) => el("li", {}, `${naamVan(kpi)}: `, samenvatting(stand(kpi, [project], cijfers))));
  return el("li", {},
    el("div", {}, el("strong", { textContent: project.titel }), el("br"), `${project.bereikNaam ?? "Bereik nog kiezen"} · ${STATUS[project.status]}`, el("ul", {}, ...regels)),
    el("div", { className: "knoppen" }, knop("Cijfers invullen", project.titel, () => invullen({ project }))));
}

/** invullen: functie die het invulscherm opent, met { project } of { kpi }. */
export function toonDashboard(vak, data, invullen) {
  const resultaat = el("div");
  const keuze = el("select", { id: "filter-bereik" }, el("option", { value: "", textContent: "Alle projecten" }), ...data.bereiken.map((b) => el("option", { value: b.id, textContent: b.titel })));
  if (!data.bereiken.some((b) => b.id === bereik)) bereik = ""; // bijvoorbeeld net verwijderd
  keuze.value = bereik;
  const ververs = () => {
    const projecten = data.projecten.filter((p) => !bereik || p.bereik === bereik);
    const gekozen = { ...data, projecten };
    // Bij een gekozen bereik vallen de KPI's weg die daar niet bij horen.
    const kpis = data.kpis.filter((k) => !bereik || k.meting === "afgerond" || projecten.some((p) => hoortBij(k, p)));
    resultaat.replaceChildren(
      ...(projecten.some((p) => p.fictief) ? [el("p", {}, mist("Er staan nog fictieve voorbeeldprojecten in. Die tellen mee in deze cijfers."))] : []),
      kpis.length ? el("ul", { className: "kpis" }, ...kpis.map((k) => kaart(k, gekozen, invullen))) : el("p", { textContent: "Er zijn geen KPI's gevonden." }),
      el("h3", { textContent: "Per project" }),
      projecten.length ? el("ul", { className: "beheer__lijst" }, ...projecten.map((p) => projectRegel(p, data, invullen))) : el("p", { textContent: "Er zijn geen projecten met dit bereik." }),
    );
  };
  keuze.addEventListener("change", () => {
    bereik = keuze.value;
    ververs();
  });
  vak.replaceChildren(el("div", { className: "veld filter" }, el("label", { htmlFor: "filter-bereik", textContent: "Bereik" }), keuze), resultaat);
  ververs();
}
