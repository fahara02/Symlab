/** The chart: an SVG in nautical miles, with the station at 0,0. North is up, so y is flipped once, here. */
import { LANDMARKS } from "./ships.js";

const SVG = "http://www.w3.org/2000/svg";
const COAST =
  "M 0.6 -40 C 0.9 -16 2.6 -11.5 1.7 -9.4 C 1.1 -8 2.5 -7 2.2 -5.7 C 1.9 -4.6 0.9 -4.4 1.2 -3.2 C 1.5 -2.2 0.7 -1.7 0.1 -0.7 " +
  "C -0.35 -0.2 -0.3 0.35 0.2 0.6 C 1 1 0.9 1.9 1.9 2.4 C 3.1 3 2.2 4.2 2.8 5.1 C 3.4 6.1 1.9 6.9 2.1 8.1 C 2.3 9.6 1.4 12 1.8 40 L 60 40 L 60 -40 Z";

function draw(name, attributes, parent, text) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}

/** Depths in fathoms, scattered but the same every night; deeper away from the coast and the rocks. */
function drawSoundings(parent) {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = -11; row <= 11; row += 1.15) {
    for (let column = -19; column < 0; column += 1.5) {
      const x = column + random() * 0.9;
      const y = row + random() * 0.7;
      const rock = Math.min(...LANDMARKS.map((mark) => Math.hypot(mark.x - x, -mark.y - y)));
      if (rock < 0.95 || Math.hypot(x, y) < 1 || Math.hypot(x + 9.2, y - 6.2) < 2.3) continue;
      if (Math.abs(x + 8.6) < 3 && Math.abs(y + 4.4 + (x + 8.6) * 0.25) < 0.6) continue;
      const depth = Math.max(2, Math.round(Math.min(-x * 5, rock * 9) * (0.7 + random() * 0.5)));
      draw("text", { x, y, class: "sounding" }, parent, depth);
    }
  }
}

function drawRanges(parent) {
  for (const miles of [2, 4, 6, 8]) {
    draw("circle", { cx: 0, cy: 0, r: miles, class: "range" }, parent);
    draw("text", { x: -miles * 0.95, y: miles * 0.32, class: "range-text" }, parent, miles);
  }
  for (let bearing = 180; bearing <= 360; bearing += 10) {
    const turn = (bearing * Math.PI) / 180;
    const long = bearing % 30 === 0;
    const [sin, cos] = [Math.sin(turn), -Math.cos(turn)];
    draw(
      "line",
      { x1: 8 * sin, y1: 8 * cos, x2: (long ? 8.3 : 8.15) * sin, y2: (long ? 8.3 : 8.15) * cos, class: "tick" },
      parent,
    );
    if (long)
      draw(
        "text",
        { x: 8.72 * sin, y: 8.72 * cos + 0.12, class: "bearing" },
        parent,
        String(bearing % 360).padStart(3, "0"),
      );
  }
}

function drawRose(parent) {
  const rose = draw("g", { transform: "translate(-9.2 6.2)", class: "rose" }, parent);
  draw("circle", { r: 1.5 }, rose);
  draw("circle", { r: 1.25 }, rose);
  for (let degrees = 0; degrees < 360; degrees += 10) {
    draw("line", { x1: 0, y1: -1.25, x2: 0, y2: degrees % 30 ? -1.36 : -1.5, transform: `rotate(${degrees})` }, rose);
  }
  for (const [name, degrees] of Object.entries({ N: 0, E: 90, S: 180, W: 270 })) {
    const turn = (degrees * Math.PI) / 180;
    draw("text", { x: 0.95 * Math.sin(turn), y: -0.95 * Math.cos(turn) + 0.14 }, rose, name);
  }
  draw("path", { d: "M 0 -1.78 L 0.1 -0.66 L 0 0.6 L -0.1 -0.66 Z", class: "needle" }, rose);
}

function drawLandmark(parent, { name, below, x, y }) {
  const group = draw("g", { transform: `translate(${x} ${-y})` }, parent);
  draw("circle", { r: 0.62, class: "shoal" }, group);
  draw("path", { d: "M -0.2 0.1 L -0.08 -0.17 L 0.06 -0.04 L 0.17 -0.14 L 0.22 0.1 Z", class: "rock" }, group);
  draw("text", { x: 0, y: below ? 0.98 : -0.76, class: "rock-name" }, group, name);
}

const HULLS = {
  lifeboat: "M 0 -0.3 C 0.16 -0.12 0.15 0.14 0.11 0.27 L -0.11 0.27 C -0.15 0.14 -0.16 -0.12 0 -0.3 Z",
  tug: "M 0 -0.25 C 0.22 -0.1 0.2 0.16 0.16 0.25 L -0.16 0.25 C -0.2 0.16 -0.22 -0.1 0 -0.25 Z",
};

export function createChart(svg) {
  draw("rect", { x: -60, y: -40, width: 120, height: 80, class: "sea" }, svg);
  draw("path", { d: COAST, class: "shallows wide" }, svg);
  draw("path", { d: COAST, class: "shallows near" }, svg);
  const beam = draw("g", { class: "beam" }, svg);
  draw("path", { d: "M 0 0 L -3.2 -20 L 3.2 -20 Z" }, beam);
  drawSoundings(svg);
  drawRanges(svg);
  drawRose(svg);
  draw("path", { d: COAST, class: "land" }, svg);
  for (const landmark of LANDMARKS) drawLandmark(svg, landmark);
  draw("text", { x: -8.6, y: -4.4, class: "water", transform: "rotate(-14 -8.6 -4.4)" }, svg, "Outer Sound");
  draw("text", { x: 0.35, y: -0.12, class: "place" }, svg, "Relay Zero");
  draw(
    "path",
    {
      d: "M 0 -0.24 L 0.07 -0.07 L 0.24 0 L 0.07 0.07 L 0 0.24 L -0.07 0.07 L -0.24 0 L -0.07 -0.07 Z",
      class: "light",
    },
    svg,
  );

  const finds = draw("g", {}, svg);
  const line = draw("line", { x1: 0, y1: 0, class: "course", visibility: "hidden" }, svg);
  const pin = draw("g", { class: "pin", visibility: "hidden" }, svg);
  draw("circle", { r: 0.26 }, pin);
  draw("path", { d: "M 0 -0.42 V 0.42 M -0.42 0 H 0.42" }, pin);
  const boats = Object.fromEntries(
    Object.entries(HULLS).map(([name, d]) => [
      name,
      draw("path", { d, class: `boat ${name}`, visibility: "hidden" }, svg),
    ]),
  );

  return {
    /** Moves the pencil mark, or rubs it out. */
    pin(position) {
      for (const mark of [pin, line]) mark.setAttribute("visibility", position ? "visible" : "hidden");
      if (!position) return;
      pin.setAttribute("transform", `translate(${position.x} ${-position.y})`);
      line.setAttribute("x2", position.x);
      line.setAttribute("y2", -position.y);
    },
    /** Draws a boat where its machine says it is; `heading` is where it is going. */
    boat(name, { x, y }, heading) {
      const boat = boats[name];
      boat.setAttribute("visibility", heading ? "visible" : "hidden");
      if (!heading) return;
      const degrees = (Math.atan2(heading.x - x, heading.y - y) * 180) / Math.PI;
      boat.setAttribute("transform", `translate(${x} ${-y}) rotate(${degrees})`);
    },
    /** Marks where a ship really was, once its story is over. */
    settle({ name, x, y }, good) {
      const group = draw("g", { class: good ? "find good" : "find", transform: `translate(${x} ${-y})` }, finds);
      draw("circle", { r: 0.13 }, group);
      draw("text", { x: 0.26, y: 0.12 }, group, name);
    },
    clear() {
      finds.replaceChildren();
    },
  };
}
