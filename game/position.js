/**
 * Reads a position out of whatever the operator types: "240 6", "bearing two four zero, six miles", "nw 7",
 * "1 south of gull rock". This is the log's derived work: it runs after the keystroke has been painted.
 */
import { LANDMARKS } from "./ships.js";

const DIGITS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const POINTS = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 };

function pointsToLetters(text) {
  return text
    .replace(/\b(north|south)[\s-]*(east|west)\b/g, (_all, first, second) => first[0] + second[0])
    .replace(/\b(north|south|east|west)\b/g, (word) => word[0]);
}

/** Words said one after another are one number, but a bearing has three digits: "two nine zero four" is 290 and 4. */
function wordsToNumbers(text) {
  const spoken = new RegExp(`\\b(?:${DIGITS.join("|")})(?:[\\s-]+(?:${DIGITS.join("|")}))*\\b`, "g");
  return text.replace(/\b(?:and )?(?:a )?half\b/g, " 0.5 ").replace(spoken, (run) =>
    run
      .split(/[\s-]+/)
      .map((word) => DIGITS.indexOf(word))
      .join("")
      .replace(/^(\d{3})(?=\d)/, "$1 "),
  );
}

/** The point `miles` away from `origin` on a bearing. */
export function pointFrom(origin, bearing, miles) {
  const turn = (bearing * Math.PI) / 180;
  return { x: origin.x + Math.sin(turn) * miles, y: origin.y + Math.cos(turn) * miles };
}

/** The position written in `text`, as `{ x, y, reading }`, or undefined when there is none yet. */
export function readPosition(text) {
  const plain = wordsToNumbers(pointsToLetters(text.toLowerCase()));
  const landmark = LANDMARKS.find(({ name }) => plain.includes(name.toLowerCase().replace("the ", "")));
  const point = plain.match(/\b(nw|ne|sw|se|n|e|s|w)\b/)?.[1];
  const numbers = [...plain.matchAll(/\d+(?:\.\d+)?/g)].map(([number]) => Number(number));
  if (landmark) {
    const miles = point ? (numbers[0] ?? 1) : 0;
    const reading = point ? `${miles} ${point.toUpperCase()} of ${landmark.name}` : `at ${landmark.name}`;
    return { ...pointFrom(landmark, POINTS[point] ?? 0, miles), reading };
  }
  const bearing = point ? POINTS[point] : numbers.shift();
  const miles = numbers[0];
  if (bearing === undefined || miles === undefined || bearing > 360 || miles > 20) return undefined;
  return {
    ...pointFrom({ x: 0, y: 0 }, bearing, miles),
    reading: `${String(bearing).padStart(3, "0")}°, ${miles} miles`,
  };
}
