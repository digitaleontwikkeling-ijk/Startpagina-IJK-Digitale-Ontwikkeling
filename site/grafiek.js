/** Lijngrafiek van één KPI, opgeteld per kwartaal, met nulmeting en doel als hulplijnen. De cijfers staan ook in een tabel ernaast. */
import { getal } from "./kpi.js";
import { el } from "./keuzes.js";

/** periode: "2027-Q1" */
const eind = (periode) => Number(periode.slice(0, 4)) * 4 + Number(periode.at(-1));
const periodeNaam = (periode) => `${periode.at(-1)}e kwartaal ${periode.slice(0, 4)}`;

const B = 360, H = 170, L = 48, R = 12, T = 20, O = 24;

function svg(tag, kenmerken, ...kinderen) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(kenmerken)) e.setAttribute(k, v);
  e.append(...kinderen);
  return e;
}

/** Ronde waarden voor de as. */
function streepjes(min, max) {
  const ruw = (max - min || Math.abs(max) || 1) / 3;
  const macht = 10 ** Math.floor(Math.log10(ruw));
  const stap = [1, 2, 5, 10].find((s) => s * macht >= ruw) * macht;
  const begin = Math.floor(min / stap), einde = Math.max(begin + 1, Math.ceil(max / stap));
  return Array.from({ length: einde - begin + 1 }, (_, i) => Number(((begin + i) * stap).toPrecision(12)));
}

export function grafiek(titel, reeks, { nulmeting, doel, eenheid }) {
  const alle = [...reeks.map((p) => p.waarde), nulmeting, doel].filter((v) => v !== undefined);
  const as = streepjes(Math.min(0, ...alle), Math.max(...alle));
  const [van, tot] = [eind(reeks[0].periode), eind(reeks.at(-1).periode)];
  const x = (p) => (van === tot ? (L + B - R) / 2 : L + 8 + ((eind(p.periode) - van) / (tot - van)) * (B - L - R - 16));
  const y = (v) => H - O - ((v - as[0]) / (as.at(-1) - as[0])) * (H - O - T);
  const kort = (v) => v.toLocaleString("nl-NL", { notation: Math.abs(v) >= 1e4 ? "compact" : "standard", maximumFractionDigits: 2 });
  const hulplijn = (v, naam, klasse, anker) => (v === undefined ? [] : [
    svg("line", { x1: L, x2: B - R, y1: y(v), y2: y(v), class: klasse }),
    svg("text", { x: anker === "end" ? B - R : L + 24, y: y(v) - 4, "text-anchor": anker, class: "grafiek__naam" }, naam),
  ]);
  const punten = reeks.map((p) => svg("circle", { cx: x(p), cy: y(p.waarde), r: 4, class: p.gemeten < p.verwacht ? "grafiek__punt grafiek__punt--deel" : "grafiek__punt" }));
  const tekst = (p) => `Tot en met ${periodeNaam(p.periode)}: ${getal(p.waarde, eenheid)}${p.gemeten < p.verwacht ? ` (${p.gemeten} van ${p.verwacht} projecten gemeten)` : ""}`;
  const beeld = svg("svg", { viewBox: `0 0 ${B} ${H}`, class: "grafiek", role: "img", "aria-label": `Grafiek ${titel}. ${reeks.map(tekst).join("; ")}` },
    ...as.flatMap((v) => [svg("line", { x1: L, x2: B - R, y1: y(v), y2: y(v), class: "grafiek__raster" }), svg("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end" }, kort(v))]),
    ...hulplijn(nulmeting, "nulmeting", "grafiek__nul", "start"),
    ...hulplijn(doel, "doel", "grafiek__doel", "end"),
    svg("polyline", { points: reeks.map((p) => `${x(p)},${y(p.waarde)}`).join(" "), class: "grafiek__lijn" }),
    ...punten,
    svg("text", { x: van === tot ? x(reeks[0]) : L, y: H - 6, "text-anchor": van === tot ? "middle" : "start" }, periodeNaam(reeks[0].periode)),
    ...(van === tot ? [] : [svg("text", { x: B - R, y: H - 6, "text-anchor": "end" }, periodeNaam(reeks.at(-1).periode))]),
  );
  // Met de muis of een vinger: de waarde van de dichtstbijzijnde meting.
  const lees = el("p", { className: "grafiek__lees", textContent: tekst(reeks.at(-1)) });
  const wijs = (nr) => {
    punten.forEach((c, i) => c.setAttribute("r", i === nr ? 6 : 4));
    lees.textContent = tekst(reeks.at(nr));
  };
  beeld.addEventListener("pointermove", (e) => {
    const vak = beeld.getBoundingClientRect();
    const muis = ((e.clientX - vak.left) / vak.width) * B;
    wijs(reeks.reduce((beste, p, i) => (Math.abs(x(p) - muis) < Math.abs(x(reeks[beste]) - muis) ? i : beste), 0));
  });
  beeld.addEventListener("pointerleave", () => wijs(-1));
  return el("div", {}, beeld, lees);
}
