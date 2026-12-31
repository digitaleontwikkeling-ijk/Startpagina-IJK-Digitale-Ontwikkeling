/** Het KPI-overzicht: alleen binnen het beheer, want de gegevens zijn besloten. */
import { el } from "./keuzes.js";
import { JAAR, KOLOMMEN, KWARTALEN, getal, hoortBij, naamVan, perPost, stand, zonderKwartaal } from "./kpi.js";

const UITLEG = {
  afgerond: "Telt vanzelf de afgeronde projecten, per kwartaal.",
  projecten: "Optelsom van alle projecten.",
  los: "Gemeten voor heel IJK, los van projecten.",
  per_fte: "Optelsom van de projecten voor Outsourcing.",
};
let bereik = ""; // het gekozen filter

const alinea = (textContent, className = "") => el("p", { textContent, className });
const ofStreep = (waarde) => (waarde === undefined ? "–" : getal(waarde));
const knop = (tekst, naam, onclick) => {
  const k = el("button", { type: "button", className: "knop knop--licht", textContent: tekst, onclick });
  k.setAttribute("aria-label", `${tekst}: ${naam}`);
  return k;
};

/** Balk naar het doel. Alleen beeld: het percentage staat er als tekst boven. */
function balk(procent) {
  const vulling = el("div", { className: "balk__vulling" });
  vulling.style.width = `${Math.min(procent ?? 0, 100)}%`;
  return el("div", { className: "balk" }, vulling);
}

/** Vier staafjes, met de waarde erboven. */
function kwartalen(kolommen) {
  const hoogste = Math.max(...KWARTALEN.map((k) => kolommen[k].waarde ?? 0));
  return el("ul", { className: "kwartalen" }, ...KWARTALEN.map((k) => {
    const { waarde } = kolommen[k];
    const staaf = el("div", { className: "kwartalen__staaf" });
    staaf.style.height = `${waarde ? Math.max(2, (waarde / hoogste) * 48) : 0}px`;
    return el("li", {}, el("div", { className: "kwartalen__vak" }, el("span", { textContent: ofStreep(waarde) }), staaf), el("span", { className: "klein", textContent: k.toUpperCase() }));
  }));
}

function details(kpi, s, { projecten, cijfers }) {
  const open = kpi.meting === "afgerond" ? zonderKwartaal(projecten) : [];
  const { fte } = s;
  return el("details", {}, el("summary", { textContent: "Details" }),
    alinea(UITLEG[kpi.meting] + (s.verwacht === undefined ? "" : ` Ingevuld bij ${s.gemeten} van ${s.verwacht}.`)),
    ...(open.length ? [alinea(`Nog zonder kwartaal: ${open.map((p) => p.titel).join(", ")}. Kies dit bij Projecten, onder Wijzigen.`)] : []),
    ...(s.zonderDoel ? [alinea("Het percentage verschijnt zodra overal waar een resultaat staat ook een doel is ingevuld.")] : []),
    ...(fte ? [alinea(`Per FTE: nulmeting ${ofStreep(fte.nulmeting)}, ${JAAR} ${ofStreep(fte.waarde)}, doel ${ofStreep(fte.doel)}`)] : []),
    ...(kpi.posten ? [el("ul", {}, ...perPost(kpi, projecten, cijfers).map((p) => el("li", { textContent: `${p.label}: ${resultaat(p)}` })))] : []));
}

function kaart(kpi, data, invullen) {
  const s = stand(kpi, data.projecten, data.cijfers);
  const eigen = kpi.meting === "afgerond" || kpi.meting === "los"; // nulmeting en doel gelden voor heel IJK
  const metDoel = !(eigen && bereik);
  const open = kpi.meting === "afgerond" ? zonderKwartaal(data.projecten).length : 0;
  return el("li", {},
    el("h4", { textContent: naamVan(kpi) }),
    el("div", {},
      el("div", { className: "kpi__kop" },
        el("p", { className: "kpi__waarde" }, ofStreep(s.waarde), " ", el("span", { className: "klein", textContent: kpi.eenheid })),
        ...(metDoel && s.procent !== undefined ? [el("p", { className: "kpi__procent", textContent: `${s.procent >= 100 ? "✓ " : ""}${s.procent}% van doel` })] : [])),
      ...(metDoel ? [...(s.waarde !== undefined && s.procent === undefined ? [] : [balk(s.procent)]), el("div", { className: "kpi__kop klein" }, el("span", { textContent: `${KOLOMMEN.nulmeting}: ${ofStreep(s.kolommen.nulmeting.waarde)}` }), el("span", { textContent: `${KOLOMMEN.doel}: ${ofStreep(s.kolommen.doel.waarde)}` }))] : [])),
    kwartalen(s.kolommen),
    ...(open ? [alinea(`${open} ${open === 1 ? "afgerond project" : "afgeronde projecten"} nog zonder kwartaal`, "mist klein")] : []),
    el("div", { className: "kpi__voet" }, details(kpi, s, data), ...(eigen && !bereik ? [knop("Invullen", kpi.titel, () => invullen({ kpi }))] : [])));
}

/** "1.100 van 1.000 uren (110%)" */
function resultaat(s, eenheid = "") {
  const doel = s.kolommen.doel.waarde;
  if (s.waarde === undefined) return doel === undefined ? `– ${eenheid}`.trim() : `doel ${getal(doel, eenheid)}`;
  return doel === undefined || s.procent === undefined ? getal(s.waarde, eenheid) : `${getal(s.waarde)} van ${getal(doel, eenheid)} (${s.procent}%)`;
}

function projectRegel(project, { kpis, cijfers }, invullen) {
  const delen = kpis.filter((k) => hoortBij(k, project)).map((kpi) => resultaat(stand(kpi, [project], cijfers), kpi.eenheid));
  return el("li", {},
    el("div", {}, el("strong", { textContent: project.titel }), el("br"), el("span", { className: "klein", textContent: project.bereikNaam ?? "Bereik nog kiezen" })),
    el("div", { className: "project__cijfers" }, ...delen.map((textContent) => el("span", { textContent }))),
    knop("Cijfers invullen", project.titel, () => invullen({ project })));
}

/** invullen: functie die het invulscherm opent, met { project } of { kpi }. */
export function toonDashboard(vak, data, invullen) {
  const inhoud = el("div");
  const keuze = el("select", { id: "filter-bereik" }, el("option", { value: "", textContent: "Alle projecten" }), ...data.bereiken.map((b) => el("option", { value: b.id, textContent: b.titel })));
  if (!data.bereiken.some((b) => b.id === bereik)) bereik = ""; // bijvoorbeeld net verwijderd
  keuze.value = bereik;
  const ververs = () => {
    const projecten = data.projecten.filter((p) => !bereik || p.bereik === bereik);
    const gekozen = { ...data, projecten };
    // Bij een gekozen bereik vallen de KPI's weg die daar niet bij horen.
    const kpis = data.kpis.filter((k) => !bereik || k.meting === "afgerond" || projecten.some((p) => hoortBij(k, p)));
    const groep = (titel, lijst) => (lijst.length ? [el("h3", { textContent: titel }), el("ul", { className: "kpis" }, ...lijst.map((k) => kaart(k, gekozen, invullen)))] : []);
    inhoud.replaceChildren(
      ...(projecten.some((p) => p.fictief) ? [alinea("Fictieve voorbeeldprojecten tellen nog mee.", "klein")] : []),
      ...groep("IJK-brede KPI's", kpis.filter((k) => k.meting !== "per_fte")),
      ...groep("Outsourcing-KPI", kpis.filter((k) => k.meting === "per_fte")),
      el("h3", { textContent: "Per project" }),
      projecten.length ? el("ul", { className: "beheer__lijst projecten__cijfers" }, ...projecten.map((p) => projectRegel(p, data, invullen))) : el("p", { textContent: "Er zijn geen projecten met dit bereik." }),
    );
  };
  keuze.addEventListener("change", () => {
    bereik = keuze.value;
    ververs();
  });
  vak.replaceChildren(el("div", { className: "veld filter" }, el("label", { htmlFor: "filter-bereik", textContent: "Bereik" }), keuze), inhoud);
  ververs();
}
