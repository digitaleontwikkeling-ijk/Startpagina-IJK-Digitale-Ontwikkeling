/** Het KPI-overzicht: alleen binnen het beheer, want de gegevens zijn besloten. */
import { NIVEAU, STATUS, el } from "./keuzes.js";
import { JAAR, KOLOMMEN, getal, hoortBij, naamVan, perPost, stand } from "./kpi.js";
import { grafiek } from "./grafiek.js";

const UITLEG = {
  afgerond: "Telt vanzelf mee: alle projecten met de status Afgerond",
  projecten: "Optelsom van alle projecten",
  los: "IJK-breed, los van projecten",
  per_fte: "Alleen projecten voor Outsourcing",
};
let bereik = ""; // het gekozen filter

const mist = (tekst) => el("span", { className: "mist", textContent: tekst });
const deel = ({ gemeten, verwacht }) => (gemeten < verwacht ? ` (ingevuld bij ${gemeten} van ${verwacht} projecten)` : "");
const feit = (kol, eenheid) => (kol.waarde === undefined ? mist("Nog niet ingevuld") : getal(kol.waarde, eenheid) + deel(kol));
const knop = (tekst, naam, onclick) => {
  const k = el("button", { type: "button", className: "knop knop--licht", textContent: tekst, onclick });
  k.setAttribute("aria-label", `${tekst}: ${naam}`);
  return k;
};

function kaart(kpi, { projecten, cijfers }, invullen) {
  const s = stand(kpi, projecten, cijfers);
  const eigen = kpi.meting === "afgerond" || kpi.meting === "los"; // nulmeting en doel gelden voor heel IJK
  const laatste = s.reeks.at(-1);
  // Pas een oordeel als het doel van alle projecten bekend is; anders vergelijk je met een half doel.
  const compleet = s.waarde !== undefined && s.doel.waarde > 0 && !(s.doel.gemeten < s.doel.verwacht) && !(eigen && bereik);
  return el("li", {},
    el("h3", { textContent: naamVan(kpi) }),
    el("p", { className: "kpi__bereik", textContent: `${NIVEAU[kpi.niveau]} · ${UITLEG[kpi.meting]}` }),
    el("p", { className: "kpi__waarde" }, s.waarde === undefined ? mist("Nog geen cijfers") : getal(s.waarde, kpi.eenheid)),
    ...(laatste ? [el("p", { className: "kpi__bereik", textContent: `${JAAR}, tot en met het ${laatste.k[1]}e kwartaal${deel(laatste)}` })] : []),
    ...(s.ontbreekt.length ? [el("p", { className: "kpi__bereik" }, mist(`Nog niet ingevuld: ${s.ontbreekt.map((k) => KOLOMMEN[k]).join(", ")}`))] : []),
    ...(compleet ? [el("span", { className: "voorbeeld", textContent: s.waarde >= s.doel.waarde ? "✓ Doel behaald" : `${Math.floor((s.waarde / s.doel.waarde) * 100)}% van het doel` })] : []),
    ...(eigen && bereik ? [] : [el("dl", {}, ...["nulmeting", "doel"].flatMap((k) => [el("dt", { textContent: KOLOMMEN[k] }), el("dd", {}, feit(s[k], kpi.eenheid))]))]),
    ...(laatste ? [
      grafiek(kpi.titel, s.reeks.map((p) => ({ ...p, periode: `${JAAR}-Q${p.k[1]}` })), { nulmeting: s.nulmeting.waarde, doel: s.doel.waarde, eenheid: kpi.eenheid }),
      el("details", {}, el("summary", { textContent: "Cijfers per kwartaal" }), el("ul", {}, ...s.reeks.map((p) => el("li", { textContent: `${KOLOMMEN[p.k]}: ${getal(p.los, kpi.eenheid)}${deel(p)}` })))),
    ] : []),
    ...(kpi.posten ? [el("details", {}, el("summary", { textContent: "Per soort verwerking" }), el("ul", {}, ...perPost(kpi, projecten, cijfers).map((p) => el("li", {},
      `${p.label}: `, ...[["nulmeting", p.nulmeting], ["doel", p.doel], [`${JAAR} tot nu toe`, p.waarde]].map(([naam, v], i) => `${i ? ", " : ""}${naam} ${v === undefined ? "–" : getal(v)}`)))))] : []),
    ...(eigen && !bereik ? [knop("Invullen", kpi.titel, () => invullen({ kpi }))] : []),
  );
}

function projectRegel(project, { kpis, cijfers }, invullen) {
  const regels = kpis.filter((k) => hoortBij(k, project)).map((kpi) => {
    const s = stand(kpi, [project], cijfers);
    const delen = [["nulmeting", s.nulmeting.waarde], ["doel", s.doel.waarde], [`${JAAR} tot nu toe`, s.waarde]].filter(([, v]) => v !== undefined).map(([naam, v]) => `${naam} ${getal(v)}`);
    return el("li", {}, `${naamVan(kpi)}: `, delen.length ? delen.join(", ") : mist("nog niet ingevuld"));
  });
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
