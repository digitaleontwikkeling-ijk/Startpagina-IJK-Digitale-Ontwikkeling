/** Vaste keuzes. De volgorde van de status is ook de volgorde op de projectenpagina. */
export const BEREIK = {
  ijk_breed: "IJK-breed",
  outsourcing: "Afdeling Outsourcing",
  outsourcing_publiek: "Outsourcing - Sector Publiek",
  outsourcing_onderwijs: "Outsourcing - Sector Onderwijs",
  outsourcing_zorg: "Outsourcing - Sector Zorg",
};
export const isOutsourcing = (bereik = "") => bereik.startsWith("outsourcing");
export const STATUS = { in_behandeling: "In behandeling", niet_gestart: "Nog niet gestart", afgerond: "Afgerond" };
export const RUBRIEK = {
  hubbi: "HubBI automatiseringsvoorbeelden",
  ai: "AI-inspiratie",
  trainingen: "Trainingen & leren",
  uitleg: "Uitleg & instructievideo's",
};
export const SOORT = {
  automatisering: "Automatisering",
  ai: "AI-toepassing",
  dashboard: "Dashboard",
  hulpmiddel: "Digitaal hulpmiddel",
  praktijkvoorbeeld: "Praktijkvoorbeeld",
  artikel: "Artikel",
  prompt: "Tip of promptvoorbeeld",
  training: "Training",
  video: "Video",
  handleiding: "Handleiding of stappenplan",
  link: "Externe link",
};

/** Maakt een element. Tekst wordt nooit als HTML gelezen. */
export function el(tag, kenmerken = {}, ...kinderen) {
  const e = Object.assign(document.createElement(tag), kenmerken);
  e.append(...kinderen);
  return e;
}

/* KPI's */
export const NIVEAU = { activiteit: "Activiteit", resultaat: "Direct resultaat", impact: "Organisatie-impact" };
