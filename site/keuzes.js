/** Vaste keuzes. De volgorde van de status is ook de volgorde op de projectenpagina. */
export const BEREIK = { team: "Team", afdeling: "Afdeling", ijk_breed: "IJK-breed" };
export const STATUS = { in_behandeling: "In behandeling", niet_gestart: "Nog niet gestart", afgerond: "Afgerond" };
export const SOORT = { automatisering: "Automatisering", ai: "AI-toepassing", dashboard: "Dashboard", hulpmiddel: "Digitaal hulpmiddel" };

/** Maakt een element. Tekst wordt nooit als HTML gelezen. */
export function el(tag, kenmerken = {}, ...kinderen) {
  const e = Object.assign(document.createElement(tag), kenmerken);
  e.append(...kinderen);
  return e;
}
