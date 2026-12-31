/**
 * Rekenregels voor de KPI's, zonder schermcode.
 *
 *   kpis     de vaste KPI's; `meting` bepaalt hoe het teamresultaat ontstaat:
 *              afgerond   telt de projecten met status Afgerond, per kwartaal waarin ze zijn afgerond
 *              projecten  optelsom van wat er per project is ingevuld
 *              los        één waarde voor heel IJK, los van projecten
 *              per_fte    alleen projecten voor Outsourcing: alle soorten verwerkingen (`posten`) samen, ook gedeeld door het aantal FTE
 *            Het resultaat is altijd de optelsom van de kwartalen. Dat vergelijken we met het doel.
 *   cijfers  één platte rij per jaar, project en post, met nulmeting, doel en q1 tot en met q4. Zonder project geldt de
 *            rij voor IJK als geheel. Zo kan bijvoorbeeld Power BI de lijst later direct lezen.
 */
/** Het jaar waarin we meten. De nulmeting is het jaar ervoor. */
export const JAAR = 2027;
export const KWARTALEN = ["q1", "q2", "q3", "q4"];
export const KOLOMMEN = { nulmeting: `Nulmeting ${JAAR - 1}`, doel: `Doel ${JAAR}`, ...Object.fromEntries(KWARTALEN.map((k) => [k, `${k[1]}e kwartaal ${JAAR}`])) };

export const getal = (waarde, eenheid = "") => `${waarde.toLocaleString("nl-NL", { maximumFractionDigits: 2 })} ${eenheid}`.trim();

/** De naam met het vaste nummer, voor in het beheer. */
export const naamVan = (kpi) => `${kpi.nummer}. ${kpi.titel}`;

export const rij = (cijfers, project, post) => cijfers.find((r) => r.jaar === JAAR && r.project === project && r.post === post) ?? {};

/** Hoort deze KPI bij dit project? Dat volgt uit het bereik (project.outsourcing komt uit bereiken.json); koppelen is niet nodig. */
export const hoortBij = (kpi, project) => kpi.meting === "projecten" || (kpi.meting === "per_fte" && project.outsourcing === true);

const som = (waarden) => (waarden.length ? waarden.reduce((a, b) => a + b, 0) : undefined);
const ingevuld = (waarden) => waarden.filter((v) => v !== undefined);

/** De ingevulde rijen waaruit een KPI bestaat. Afgeronde projecten worden geteld in het kwartaal waarin ze klaar waren. */
function rijenVan(kpi, projecten, cijfers) {
  if (kpi.meting === "projecten") return projecten.map((p) => ({ ...rij(cijfers, p.id, kpi.id), project: p.id }));
  if (kpi.meting === "per_fte") return projecten.flatMap((p) => kpi.posten.map((x) => ({ ...rij(cijfers, p.id, x.id), project: p.id })));
  const { nulmeting, doel, ...rest } = rij(cijfers, undefined, kpi.id);
  if (kpi.meting === "los") return [{ nulmeting, doel, ...rest }];
  const aantal = (k) => projecten.filter((p) => p.status === "afgerond" && p.afgerond_in === `${JAAR}-${k}`).length || undefined;
  return [{ nulmeting, doel, ...Object.fromEntries(KWARTALEN.map((k) => [k, aantal(k)])) }];
}

/** Optelsom van de kwartalen; undefined als er nog niets is ingevuld. */
export const optelsom = (r) => som(ingevuld(KWARTALEN.map((k) => r[k])));

/** Deel van het doel in hele procenten, naar beneden afgerond: 99,6% is nog niet behaald. */
export const procent = (waarde, doel) => (waarde === undefined || !(doel > 0) ? undefined : Math.floor((waarde / doel) * 100 + 1e-9));

/** Verwerkingen per FTE in één kolom, over de projecten waarvan het aantal FTE bekend is. Zo telt een groot team zwaarder. */
function perFte(kpi, projecten, cijfers, k) {
  const paren = projecten.map((p) => [som(ingevuld(kpi.posten.map((x) => rij(cijfers, p.id, x.id)[k]))), rij(cijfers, p.id, "fte")[k]]).filter(([aantal, fte]) => aantal !== undefined && fte > 0);
  return paren.length ? som(paren.map(([a]) => a)) / som(paren.map(([, fte]) => fte)) : undefined;
}

/**
 * De stand van een KPI over de opgegeven projecten.
 *   kolommen   per kolom { waarde, gemeten, verwacht }; gemeten en verwacht zijn aantallen projecten
 *   waarde     de optelsom van de kwartalen
 *   procent    de waarde als deel van het doel; alleen als alles met een resultaat ook een doel heeft, anders vergelijk je scheef
 *   reeks      de kwartalen opgeteld, voor de grafiek
 *   fte        nulmeting, doel en waarde per FTE, bij verwerkingen
 */
export function stand(kpi, projecten, cijfers) {
  const mee = projecten.filter((p) => hoortBij(kpi, p));
  const rijen = rijenVan(kpi, mee.length ? mee : kpi.meting === "afgerond" ? projecten : [], cijfers);
  const perProject = kpi.meting === "projecten" || kpi.meting === "per_fte";
  const kolommen = Object.fromEntries(Object.keys(KOLOMMEN).map((k) => {
    const gevuld = rijen.filter((r) => r[k] !== undefined);
    return [k, { waarde: som(gevuld.map((r) => r[k])), ...(perProject ? { gemeten: new Set(gevuld.map((r) => r.project)).size, verwacht: mee.length } : {}) }];
  }));
  const metResultaat = rijen.filter((r) => optelsom(r) !== undefined);
  const waarde = som(metResultaat.map(optelsom));
  let totaal = 0;
  const reeks = KWARTALEN.filter((k) => kolommen[k].waarde !== undefined).map((k) => ({ ...kolommen[k], k, waarde: (totaal += kolommen[k].waarde) }));
  const fteKwartalen = kpi.meting === "per_fte" ? ingevuld(KWARTALEN.map((k) => perFte(kpi, mee, cijfers, k))) : [];
  return {
    kolommen, waarde, reeks,
    zonderDoel: metResultaat.some((r) => r.doel === undefined),
    procent: metResultaat.some((r) => r.doel === undefined) ? undefined : procent(waarde, kolommen.doel.waarde),
    ...(kpi.meting === "per_fte" ? { fte: { nulmeting: perFte(kpi, mee, cijfers, "nulmeting"), doel: perFte(kpi, mee, cijfers, "doel"), waarde: som(fteKwartalen) } } : {}),
  };
}

/** Afgeronde projecten waarvan nog niet bekend is in welk kwartaal; die tellen nog niet mee. */
export const zonderKwartaal = (projecten) => projecten.filter((p) => p.status === "afgerond" && !p.afgerond_in);

/** Totalen per soort verwerking, over alle projecten waar de KPI bij hoort. */
export function perPost(kpi, projecten, cijfers) {
  return kpi.posten.map((post) => ({ label: post.label, ...stand({ ...kpi, posten: [post] }, projecten, cijfers) }));
}

/** De openbare resultaten: alleen van projecten waarbij de beheerder dat heeft aangevinkt. */
export function openbaar({ kpis, projecten, cijfers }) {
  const rond = (v) => Math.round(v * 100) / 100;
  return projecten.filter((p) => cijfers.some((r) => r.jaar === JAAR && r.project === p.id && r.vrijgegeven)).flatMap((p) => kpis.filter((k) => hoortBij(k, p)).flatMap((kpi) => {
    const s = stand(kpi, [p], cijfers);
    // Een resultaat per FTE zonder aantal FTE bestaat niet; dan blijft het weg.
    const { waarde, nulmeting } = s.fte ?? { waarde: s.waarde, nulmeting: s.kolommen.nulmeting.waarde };
    if (waarde === undefined) return [];
    return [{
      project: p.id, titel: kpi.titel, eenheid: s.fte ? `${kpi.eenheid} per FTE` : kpi.eenheid, periode: `${JAAR}, tot en met het ${s.reeks.at(-1).k[1]}e kwartaal`, waarde: rond(waarde),
      ...(nulmeting === undefined ? {} : { nulmeting: rond(nulmeting), nulmeting_jaar: JAAR - 1 }),
    }];
  }));
}
