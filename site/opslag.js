/**
 * Projecten lezen en bewaren voor de projectenpagina, waar iedereen mag bewerken.
 *
 * PROEFVERSIE: de site is nu statisch en openbaar. Wijzigingen blijven daarom in de browser van de gebruiker, bovenop
 * projecten.json. Komt de site intern te staan met een eigen database, vervang dan alleen de functies hieronder door
 * aanroepen naar die database (bijvoorbeeld GET en PUT /api/projecten). Controleer daar op de server wie er is ingelogd en
 * of de velden kloppen, en bewaar wie wat wanneer wijzigde. De pagina zelf hoeft dan niet te veranderen, op de melding
 * over de proefversie na.
 */
import { laad } from "./overzicht.js";

const SLEUTEL = "ijk-startpagina-projecten";

/** Alleen de gewijzigde en nieuwe projecten, per id. */
function eigen() {
  try {
    return JSON.parse(localStorage.getItem(SLEUTEL)) ?? {};
  } catch {
    return {};
  }
}

export async function laadProjecten() {
  const basis = await laad("projecten");
  const mijn = eigen();
  const nieuw = Object.values(mijn).filter((p) => !basis.some((b) => b.id === p.id));
  return [...nieuw.reverse(), ...basis.map((p) => mijn[p.id] ?? p)];
}

/** Geeft een fout als de browser niets wil bewaren. */
export async function bewaarProject(project) {
  localStorage.setItem(SLEUTEL, JSON.stringify({ ...eigen(), [project.id]: project }));
}

export const heeftWijzigingen = () => Object.keys(eigen()).length > 0;
export const wisWijzigingen = () => localStorage.removeItem(SLEUTEL);
