/**
 * Rekenregels voor KPI's, zonder schermcode.
 *
 * Drie platte lijsten, zodat een koppeling met bijvoorbeeld Power BI ze later direct kan lezen of vullen:
 *   kpis         de definitie, met nulmeting en doel voor Team DO als geheel
 *   koppelingen  KPI × project, met nulmeting, doel en bijdrage van dat project
 *   metingen     één waarde per KPI, project en periode; zonder project geldt de waarde voor Team DO als geheel
 *
 * Geen dubbeltellingen: per KPI ligt vast of het teamresultaat de optelsom van de projecten is ("som") of apart wordt
 * gemeten ("apart"). De twee worden nooit gemengd.
 */
const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const DELEN = {
  maand: MAANDEN.map((_, i) => `-${String(i + 1).padStart(2, "0")}`),
  kwartaal: ["-Q1", "-Q2", "-Q3", "-Q4"],
  halfjaar: ["-H1", "-H2"],
  jaar: [""],
};

/** Laatste maand van een periode, als doorlopend getal: om te sorteren en voor de tijdas. */
export function eind(periode) {
  const [jaar, deel = "12"] = periode.split("-");
  const maand = deel[0] === "Q" ? deel[1] * 3 : deel[0] === "H" ? deel[1] * 6 : Number(deel);
  return jaar * 12 + maand - 1;
}

export function periodeNaam(periode) {
  const [jaar, deel] = periode.split("-");
  if (!deel) return jaar;
  if (deel[0] === "Q") return `${deel[1]}e kwartaal ${jaar}`;
  if (deel[0] === "H") return `${deel[1]}e halfjaar ${jaar}`;
  return `${MAANDEN[deel - 1]} ${jaar}`;
}

/** Perioden om uit te kiezen, nieuwste eerst: van drie jaar terug tot en met de lopende periode. */
export function perioden(frequentie, nu = new Date()) {
  const delen = DELEN[frequentie];
  const lengte = 12 / delen.length;
  const grens = nu.getFullYear() * 12 + nu.getMonth() + lengte; // de lopende periode is begonnen, maar nog niet voorbij
  return [0, 1, 2, 3].flatMap((terug) => delen.map((d) => `${nu.getFullYear() - terug}${d}`).reverse()).filter((p) => eind(p) < grens);
}

export function getal(waarde, eenheid = "") {
  const n = waarde.toLocaleString("nl-NL", { maximumFractionDigits: 2 });
  if (eenheid === "%") return `${n}%`;
  if (eenheid.startsWith("€")) return `€ ${n}${eenheid.slice(1)}`;
  return `${n} ${eenheid}`.trim();
}

/** Het verschil tussen twee percentages is in procentpunten. */
export const verschil = (waarde, nulmeting, eenheid) => (waarde > nulmeting ? "+" : "") + getal(Math.round((waarde - nulmeting) * 1e6) / 1e6, eenheid === "%" ? "procentpunt" : eenheid);

export const behaald = (waarde, doel, richting) => (richting === "lager" ? waarde <= doel : waarde >= doel);

const opTijd = (a, b) => eind(a.periode) - eind(b.periode);

/**
 * De stand van een KPI. `projecten` zijn alle bestaande projecten; `selectie` is null (Team DO als geheel) of een
 * verzameling project-id's. Geeft null als de KPI niet bij de selectie hoort.
 * reeks: [{ periode, waarde, gemeten, verwacht }] op volgorde van tijd.
 */
export function stand(kpi, { koppelingen, metingen, projecten }, selectie = null) {
  const bestaat = new Set(projecten.map((p) => p.id));
  const links = koppelingen.filter((k) => k.kpi === kpi.id && bestaat.has(k.project) && (!selectie || selectie.has(k.project)));
  const eigen = metingen.filter((m) => m.kpi === kpi.id);
  if (selectie && !links.length) return null;

  if (selectie && links.length === 1) {
    const [k] = links;
    return { bron: k, project: k.project, reeks: eigen.filter((m) => m.project === k.project).sort(opTijd) };
  }
  if (kpi.telling === "apart") {
    return selectie
      ? { bron: {}, reeks: [], opmerking: "Deze KPI wordt voor het hele team gemeten en telt niet op over projecten. Kies één project of bekijk de resultaten per project hieronder." }
      : { bron: kpi, reeks: eigen.filter((m) => !m.project).sort(opTijd) };
  }
  const som = new Map();
  for (const m of eigen) {
    if (!links.some((k) => k.project === m.project)) continue;
    const s = som.get(m.periode) ?? { periode: m.periode, waarde: 0, gemeten: 0, verwacht: links.length };
    s.waarde += m.waarde;
    s.gemeten += 1;
    som.set(m.periode, s);
  }
  return {
    bron: selectie ? {} : kpi,
    reeks: [...som.values()].sort(opTijd),
    opmerking: selectie ? `Optelsom van ${links.length} projecten. Een nulmeting en doel gelden per project of voor het hele team.` : undefined,
  };
}

/** Wat er nog niet is vastgelegd bij een KPI. */
export function ontbreekt(kpi) {
  const velden = { definitie: "definitie", meetmethode: "meetmethode", eenheid: "eenheid", bron: "gegevensbron", frequentie: "meetfrequentie", nulmeting: "nulmeting", doel: "doelstelling" };
  return Object.keys(velden).filter((v) => kpi[v] === undefined).map((v) => velden[v]);
}

/** De openbare resultaten: per project en KPI alleen de nieuwste meetwaarde die is vrijgegeven. */
export function openbaar({ kpis, koppelingen, metingen }) {
  return koppelingen.flatMap((k) => {
    const kpi = kpis.find((x) => x.id === k.kpi);
    const m = metingen.filter((x) => x.vrijgegeven && x.kpi === k.kpi && x.project === k.project).sort(opTijd).at(-1);
    if (!kpi || !m) return [];
    return [{
      project: k.project, titel: kpi.titel, eenheid: kpi.eenheid ?? "", periode: m.periode, waarde: m.waarde,
      ...(k.nulmeting === undefined ? {} : { nulmeting: k.nulmeting }),
      ...(m.toelichting ? { toelichting: m.toelichting } : {}),
    }];
  });
}
