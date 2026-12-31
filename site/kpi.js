/**
 * Rekenregels voor de KPI's, zonder schermcode.
 *
 *   kpis     de vaste KPI's; `meting` bepaalt hoe het teamresultaat ontstaat:
 *              afgerond   telt de projecten met status Afgerond
 *              projecten  optelsom van wat er per project is ingevuld
 *              los        één waarde voor heel IJK, los van projecten
 *              per_fte    alleen projecten voor Outsourcing: alle soorten verwerkingen (`posten`) samen, gedeeld door het aantal FTE
 *   cijfers  één platte rij per jaar, project en post, met nulmeting, doel en q1 tot en met q4. Zonder project geldt de
 *            rij voor IJK als geheel. Zo kan bijvoorbeeld Power BI de lijst later direct lezen.
 */
import { isOutsourcing } from "./keuzes.js";

/** Het jaar waarin we meten. De nulmeting is het jaar ervoor. */
export const JAAR = 2027;
export const KWARTALEN = ["q1", "q2", "q3", "q4"];
export const KOLOMMEN = { nulmeting: `Nulmeting ${JAAR - 1}`, doel: `Doel ${JAAR}`, ...Object.fromEntries(KWARTALEN.map((k) => [k, `${k[1]}e kwartaal ${JAAR}`])) };

export const getal = (waarde, eenheid = "") => `${waarde.toLocaleString("nl-NL", { maximumFractionDigits: 2 })} ${eenheid}`.trim();

/** De naam met het vaste nummer, voor in het beheer. */
export const naamVan = (kpi) => `${kpi.nummer}. ${kpi.titel}`;

export const rij = (cijfers, project, post) => cijfers.find((r) => r.jaar === JAAR && r.project === project && r.post === post) ?? {};

/** Hoort deze KPI bij dit project? Dat volgt uit het bereik; koppelen is niet nodig. */
export const hoortBij = (kpi, project) => kpi.meting === "projecten" || (kpi.meting === "per_fte" && isOutsourcing(project.bereik));

const som = (waarden) => (waarden.length ? waarden.reduce((a, b) => a + b, 0) : undefined);
const ingevuld = (waarden) => waarden.filter((v) => v !== undefined);

/** De waarde van één kolom: { waarde, gemeten, verwacht } (aantal projecten). */
function kolom(kpi, projecten, cijfers, k) {
  if (kpi.meting === "projecten") {
    const waarden = ingevuld(projecten.map((p) => rij(cijfers, p.id, kpi.id)[k]));
    return { waarde: som(waarden), gemeten: waarden.length, verwacht: projecten.length };
  }
  if (kpi.meting === "per_fte") {
    // Een project telt pas mee als het aantal FTE bekend is. Samen delen, zodat een groot team zwaarder telt dan een klein team.
    const paren = projecten.map((p) => [som(ingevuld(kpi.posten.map((x) => rij(cijfers, p.id, x.id)[k]))), rij(cijfers, p.id, "fte")[k]]).filter(([aantal, fte]) => aantal !== undefined && fte > 0);
    return { waarde: paren.length ? som(paren.map(([a]) => a)) / som(paren.map(([, fte]) => fte)) : undefined, gemeten: paren.length, verwacht: projecten.length };
  }
  return { waarde: rij(cijfers, undefined, kpi.id)[k] };
}

/**
 * De stand van een KPI over de opgegeven projecten.
 * waarde: het resultaat van dit jaar tot nu toe. reeks: hetzelfde, opgeteld per kwartaal, voor de grafiek.
 */
export function stand(kpi, projecten, cijfers) {
  const mee = projecten.filter((p) => hoortBij(kpi, p));
  const [nulmeting, doel] = ["nulmeting", "doel"].map((k) => kolom(kpi, mee, cijfers, k));
  if (kpi.meting === "afgerond") return { nulmeting, doel, waarde: projecten.filter((p) => p.status === "afgerond").length, reeks: [], ontbreekt: [] };
  let totaal = 0;
  const kwartalen = KWARTALEN.map((k) => ({ k, ...kolom(kpi, mee, cijfers, k) }));
  const reeks = kwartalen.filter((x) => x.waarde !== undefined).map((x) => ({ ...x, los: x.waarde, waarde: (totaal += x.waarde) }));
  const laatste = reeks.at(-1)?.k;
  return { nulmeting, doel, waarde: reeks.at(-1)?.waarde, reeks, verwacht: mee.length, ontbreekt: kwartalen.filter((x) => x.waarde === undefined && x.k < (laatste ?? "")).map((x) => x.k) };
}

/** Totalen per soort verwerking, over alle projecten waar de KPI bij hoort. */
export function perPost(kpi, projecten, cijfers) {
  const mee = projecten.filter((p) => hoortBij(kpi, p));
  const tel = (post, kolommen) => som(ingevuld(mee.flatMap((p) => kolommen.map((k) => rij(cijfers, p.id, post.id)[k]))));
  return kpi.posten.map((post) => ({ label: post.label, nulmeting: tel(post, ["nulmeting"]), doel: tel(post, ["doel"]), waarde: tel(post, KWARTALEN) }));
}

/** De openbare resultaten: alleen van projecten waarbij de beheerder dat heeft aangevinkt. */
export function openbaar({ kpis, projecten, cijfers }) {
  const rond = (v) => Math.round(v * 100) / 100;
  return projecten.filter((p) => cijfers.some((r) => r.jaar === JAAR && r.project === p.id && r.vrijgegeven)).flatMap((p) => kpis.filter((k) => hoortBij(k, p)).flatMap((kpi) => {
    const s = stand(kpi, [p], cijfers);
    if (s.waarde === undefined) return [];
    return [{
      project: p.id, titel: kpi.titel, eenheid: kpi.eenheid, periode: `${JAAR}, tot en met het ${s.reeks.at(-1).k[1]}e kwartaal`, waarde: rond(s.waarde),
      ...(s.nulmeting.waarde === undefined ? {} : { nulmeting: rond(s.nulmeting.waarde), nulmeting_jaar: JAAR - 1 }),
    }];
  }));
}
