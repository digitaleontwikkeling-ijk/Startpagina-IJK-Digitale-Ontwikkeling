/** Dashboard "Resultaten & Impact": alleen binnen het beheer, want de gegevens zijn besloten. */
import { NIVEAU, TELLING, el } from "./keuzes.js";
import { behaald, getal, periodeNaam, stand, verschil } from "./kpi.js";
import { grafiek } from "./grafiek.js";
import { tabel } from "./overzicht.js";

const VRAAG = { activiteit: "Wat hebben we gedaan?", resultaat: "Wat heeft het opgeleverd?", impact: "Welk effect zien we binnen IJK?" };
const filter = { periode: "", afdeling: "", project: "", kpi: "" };

const mist = (tekst) => el("span", { className: "mist", textContent: tekst });
const waarde = (v, eenheid, anders) => (v === undefined ? mist(anders) : getal(v, eenheid));

function keuzelijst(id, label, alles, opties, bijKeuze) {
  if (!opties.some(([v]) => v === filter[id])) filter[id] = ""; // bijvoorbeeld een project dat net is verwijderd
  const select = el("select", { id: `filter-${id}` }, el("option", { value: "", textContent: alles }), ...opties.map(([value, textContent]) => el("option", { value, textContent })));
  select.value = filter[id];
  select.addEventListener("change", () => {
    filter[id] = select.value;
    bijKeuze();
  });
  return el("div", { className: "veld" }, el("label", { htmlFor: select.id, textContent: label }), select);
}

const inPeriode = (reeks) => reeks.filter((m) => !filter.periode || m.periode.startsWith(filter.periode));

function oordeel(laatste, bron, richting) {
  // Geen oordeel over een onvolledige optelsom.
  if (!laatste || bron.doel === undefined || !richting || laatste.gemeten < laatste.verwacht) return [];
  return [el("span", { className: "voorbeeld", textContent: behaald(laatste.waarde, bron.doel, richting) ? "✓ Doel behaald" : "Doel nog niet behaald" })];
}

const cijfers = (reeks, eenheid) => el("details", {}, el("summary", { textContent: "Alle cijfers" }),
  el("ul", {}, ...[...reeks].reverse().map((p) => el("li", { textContent: `${periodeNaam(p.periode)}: ${getal(p.waarde, eenheid)}${p.verwacht ? ` (${p.gemeten} van ${p.verwacht} projecten gemeten)` : ""}` }))));

function kaart(kpi, s, naamVan) {
  const reeks = inPeriode(s.reeks);
  const laatste = reeks.at(-1);
  const { nulmeting, doel, doel_jaar: jaar } = s.bron;
  const eenheid = kpi.eenheid ?? "";
  const feiten = s.bron.id ? [
    ["Nulmeting", waarde(nulmeting, eenheid, "Nog geen nulmeting")],
    ["Doel", el("span", {}, waarde(doel, eenheid, "Nog geen doel vastgesteld"), doel !== undefined && jaar ? ` (${jaar})` : "")],
    ...(laatste && nulmeting !== undefined ? [["Sinds de nulmeting", verschil(laatste.waarde, nulmeting, eenheid)]] : []),
  ] : [];
  return el("li", {},
    el("h4", { textContent: kpi.titel }),
    el("p", { className: "kpi__bereik", textContent: s.project ? `Project: ${naamVan(s.project)}` : s.bron.id ? `Team DO als geheel · ${TELLING[kpi.telling] ?? "manier van tellen nog niet gekozen"}` : "Selectie van projecten" }),
    el("p", { className: "kpi__waarde" }, laatste ? getal(laatste.waarde, eenheid) : mist("Nog geen meetwaarde")),
    ...(laatste ? [el("p", { className: "kpi__bereik", textContent: periodeNaam(laatste.periode) + (laatste.gemeten < laatste.verwacht ? ` · onvolledig: ${laatste.gemeten} van ${laatste.verwacht} projecten gemeten` : "") })] : []),
    ...oordeel(laatste, s.bron, kpi.richting),
    ...(feiten.length ? [el("dl", {}, ...feiten.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", {}, v)]))] : []),
    ...(s.opmerking ? [el("p", { className: "kpi__bereik", textContent: s.opmerking })] : []),
    ...(laatste ? [grafiek(kpi.titel, reeks, { nulmeting, doel, eenheid }), cijfers(reeks, eenheid)] : []),
  );
}

/** Per koppeling een rij; "Meer weten?" toont de bijdrage en de ontwikkeling. */
function perProject(rijen) {
  return tabel(rijen, {
    bijschrift: "Resultaten per project",
    eersteKolom: "Project",
    kolommen: [
      ["KPI", (r) => r.kpi.titel],
      ["Nulmeting", (r) => waarde(r.koppeling.nulmeting, r.kpi.eenheid, "Ontbreekt")],
      ["Laatste waarde", (r) => (r.laatste ? `${getal(r.laatste.waarde, r.kpi.eenheid)} (${periodeNaam(r.laatste.periode)})` : mist("Nog niet gemeten"))],
      ["Doel", (r) => waarde(r.koppeling.doel, r.kpi.eenheid, "Niet vastgesteld")],
    ],
    details: (r) => [
      ...oordeel(r.laatste, r.koppeling, r.kpi.richting),
      ...(r.aandeel ? [el("p", { textContent: r.aandeel })] : []),
      ...(r.reeks.length ? [el("div", { className: "details__grafiek" }, grafiek(r.kpi.titel, r.reeks, { ...r.koppeling, eenheid: r.kpi.eenheid ?? "" })), cijfers(r.reeks, r.kpi.eenheid)] : []),
    ],
  });
}

function inhoud({ projecten, kpis, koppelingen, metingen }) {
  const data = { projecten, koppelingen, metingen };
  const naamVan = (id) => projecten.find((p) => p.id === id)?.titel;
  const gekozen = projecten.filter((p) => (!filter.project || p.id === filter.project) && (!filter.afdeling || p.afdeling === filter.afdeling));
  const selectie = filter.project || filter.afdeling ? new Set(gekozen.map((p) => p.id)) : null;
  const zichtbaar = kpis.filter((k) => !filter.kpi || k.id === filter.kpi).map((kpi) => ({ kpi, s: stand(kpi, data, selectie) })).filter(({ s }) => s);

  const zonder = (test) => zichtbaar.filter(test).length;
  const tegels = [
    [zichtbaar.length, "KPI's in dit overzicht"],
    [zonder(({ s }) => !inPeriode(s.reeks).length), "zonder meetwaarde"],
    ...(selectie ? [] : [[zonder(({ kpi }) => kpi.nulmeting === undefined), "zonder nulmeting"], [zonder(({ kpi }) => kpi.doel === undefined), "zonder doel"]]),
  ];

  const rijen = zichtbaar.flatMap(({ kpi }) => koppelingen.filter((k) => k.kpi === kpi.id && gekozen.some((p) => p.id === k.project)).map((koppeling) => {
    const reeks = inPeriode(stand(kpi, data, new Set([koppeling.project])).reeks);
    const laatste = reeks.at(-1);
    const team = kpi.telling === "som" && laatste && stand(kpi, data).reeks.find((p) => p.periode === laatste.periode);
    return {
      titel: naamVan(koppeling.project), beschrijving: koppeling.bijdrage ?? "Nog niet beschreven hoe dit project bijdraagt aan de doelstellingen van Team DO.",
      kpi, koppeling, reeks, laatste,
      aandeel: team && team.gemeten === team.verwacht && team.waarde > 0 && laatste.waarde >= 0 ? `Aandeel in het teamresultaat van ${periodeNaam(laatste.periode)}: ${getal((laatste.waarde / team.waarde) * 100, "%")}` : "",
    };
  }));
  const los = gekozen.filter((p) => !koppelingen.some((k) => k.project === p.id));

  return [
    el("ul", { className: "tellers" }, ...tegels.map(([n, t]) => el("li", {}, el("strong", { textContent: n }), ` ${t}`))),
    ...(zichtbaar.length ? [] : [el("p", { textContent: kpis.length ? "Geen KPI's bij deze keuze." : "Er staan nog geen KPI's in het register." })]),
    ...Object.entries(NIVEAU).flatMap(([niveau, naam]) => {
      const groep = zichtbaar.filter(({ kpi }) => kpi.niveau === niveau);
      return groep.length ? [el("section", {}, el("h3", { textContent: naam }), el("p", { textContent: VRAAG[niveau] }), el("ul", { className: "kpis" }, ...groep.map(({ kpi, s }) => kaart(kpi, s, naamVan))))] : [];
    }),
    el("section", {}, el("h3", { textContent: "Resultaten per project" }),
      el("p", { textContent: "De bijdrage van elk project apart. Alleen bij KPI's met “Optelsom van de projecten” vormen deze waarden samen het teamresultaat." }),
      ...(rijen.length ? [perProject(rijen)] : [el("p", {}, mist("Nog geen projecten gekoppeld aan deze KPI's."))]),
      ...(los.length && !filter.kpi ? [el("p", { textContent: `Nog zonder KPI: ${los.map((p) => p.titel).join(", ")}.` })] : [])),
  ];
}

export function toonDashboard(vak, data) {
  const resultaat = el("div");
  const ververs = () => resultaat.replaceChildren(...inhoud(data));
  const jaren = [...new Set(data.metingen.map((m) => m.periode.slice(0, 4)))].sort().reverse();
  const afdelingen = [...new Set(data.projecten.map((p) => p.afdeling).filter(Boolean))].sort();
  vak.replaceChildren(
    el("div", { className: "filters" },
      keuzelijst("periode", "Periode", "Alle jaren", jaren.map((j) => [j, j]), ververs),
      keuzelijst("afdeling", "Afdeling", "Alle afdelingen", afdelingen.map((a) => [a, a]), ververs),
      keuzelijst("project", "Project", "Team DO als geheel", data.projecten.map((p) => [p.id, p.titel]), ververs),
      keuzelijst("kpi", "KPI", "Alle KPI's", data.kpis.map((k) => [k.id, k.titel]), ververs)),
    resultaat);
  ververs();
}
