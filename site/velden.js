/** Formuliervelden, gedeeld door het beheer en de projectenpagina. */
import { BEREIK, STATUS, el } from "./keuzes.js";

/** projecten: functie die de huidige projecten geeft, voor de suggesties bij Afdeling. */
export const projectVelden = (projecten) => [
  { id: "titel", label: "Naam van het project" },
  { id: "beschrijving", label: "Beschrijving", lang: true },
  { id: "bereik", label: "Bereik", keuzes: BEREIK },
  { id: "afdeling", label: "Afdeling", vrij: true, suggesties: () => projecten().map((p) => p.afdeling) },
  { id: "eigenaar_business", label: "Eigenaar vanuit de businessteams" },
  { id: "eigenaar_do", label: "Verantwoordelijke vanuit team Digitale Ontwikkeling" },
  { id: "status", label: "Status", keuzes: STATUS },
];

export function veld({ id, label, uitleg, lang, keuzes, type, vink, vrij, suggesties }, item) {
  if (vink) return el("div", { className: "veld veld--vink" }, el("label", {}, el("input", { id, name: id, type: "checkbox", checked: Boolean(item[id]) }), ` ${label}`));
  const opties = typeof keuzes === "function" ? keuzes(item) : keuzes;
  const invoer = opties
    ? el("select", {}, el("option", { value: "", textContent: "Maak een keuze" }), ...Object.entries(opties).map(([value, textContent]) => el("option", { value, textContent })))
    : lang
      ? el("textarea", { rows: 6 })
      : el("input", { type: type ?? "text", ...(type === "number" ? { step: "any" } : { maxLength: type === "url" ? 2000 : 120 }) });
  if (type === "url") Object.assign(invoer, { pattern: "https?://.+", placeholder: "https://", title: "Een adres dat begint met https://" });
  Object.assign(invoer, { id, name: id, required: !vrij, value: id === "periode" && item[id] ? `p${item[id]}` : item[id] ?? "" });
  const extra = [];
  if (uitleg) {
    extra.push(el("p", { id: `uitleg-${id}`, className: "veld__uitleg", textContent: uitleg }));
    invoer.setAttribute("aria-describedby", `uitleg-${id}`);
  }
  if (suggesties) {
    extra.push(el("datalist", { id: `suggesties-${id}` }, ...[...new Set(suggesties().filter(Boolean))].map((value) => el("option", { value }))));
    invoer.setAttribute("list", `suggesties-${id}`);
  }
  return el("div", { className: "veld" }, el("label", { htmlFor: id, textContent: label + (vrij ? " (niet verplicht)" : "") }), ...extra, invoer);
}
