import { SOORT, el } from "./keuzes.js";
import { toonOverzicht } from "./overzicht.js";

// Hier gaat "Ik heb interesse" naartoe.
const INTERESSE_EMAIL = "digitaleontwikkeling@ijk.nl";

function interesse(o) {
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
