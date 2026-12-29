import { SOORT, el } from "./keuzes.js";
import { toonOverzicht } from "./overzicht.js";

// TODO: e-mailadres invullen waar "Ik heb interesse" naartoe gaat. Zolang dit leeg is, staat er een verwijzing naar het team.
const INTERESSE_EMAIL = "";

function interesse(o) {
  if (!INTERESSE_EMAIL) return el("p", {}, el("strong", { textContent: "Interesse in deze oplossing? " }), "Laat het weten aan team Digitale Ontwikkeling.");
  const onderwerp = encodeURIComponent(`Interesse in: ${o.titel}`);
  const tekst = encodeURIComponent(`Hallo,\n\nIk heb interesse in de oplossing "${o.titel}".\n\nMijn team of afdeling:\nWaarvoor ik de oplossing wil gebruiken:\n`);
  return el("a", { className: "knop", href: `mailto:${INTERESSE_EMAIL}?subject=${onderwerp}&body=${tekst}`, textContent: "Ik heb interesse" });
}

toonOverzicht({
  soort: "oplossingen",
  eersteKolom: "Oplossing",
  kolommen: [
    ["Soort", (o) => SOORT[o.soort]],
    ["In gebruik bij", (o) => o.gebruikt_door],
  ],
  details: (o) => [el("p", {}, "Contactpersoon: ", el("strong", { textContent: o.contactpersoon })), interesse(o)],
});
