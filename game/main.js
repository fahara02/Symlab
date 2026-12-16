/**
 * Night Watch. Symlab Ison hears you tune, Symlab Kalam turns your log into a pin after each keystroke is painted, and
 * Symlab FSM decides what may happen next. This file only joins the three to the page.
 */
import { toTable } from "./vendor/fsm/index.js";
import { createKalam } from "./vendor/kalam/index.js";
import { createChart } from "./chart.js";
import { createBoat, createStation, events, outcome } from "./machines.js";
import { readPosition } from "./position.js";
import { SHIPS } from "./ships.js";
import { openReceiver } from "./tuner.js";

/** How near the note must be (a share of an octave), and how long it must be held. */
const IN_TUNE = 0.06;
const HOLD_FRAMES = 60;
const LETTERS_PER_SECOND = 32;

const byId = (id) => document.getElementById(id);
const chart = createChart(byId("chart"));
const log = byId("log");
const dial = byId("dial");
const orders = [...document.querySelectorAll("[data-order]")];
const panels = [...document.querySelectorAll("[data-panel]")];
const narrow = matchMedia("(max-width: 900px)");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let station;
let boats = {};
let receiver;
let held = 0;
let steps = 0;
let keys = 0;
let pins = 0;
let typing = 0;

// ---- The log: a textarea with the shape of an editor, so Kalam can attach to it -----------------------------------

const editor = {
  state: { doc: { text: "" }, selection: { from: 0, to: 0 } },
  listeners: new Set(),
  on: (_event, listener) => editor.listeners.add(listener),
  off: (_event, listener) => editor.listeners.delete(listener),
  getJSON: () => ({ text: editor.state.doc.text }),
  write(text) {
    editor.state = { doc: { text }, selection: { from: text.length, to: text.length } };
    for (const listener of [...editor.listeners]) listener({ transaction: { docChanged: true } });
  },
};
const kalam = createKalam(editor);
const positionIn = (snapshot) => snapshot.memo("position", ({ json }) => readPosition(json.text) ?? null);

kalam.subscribe("derived", (snapshot) => {
  const position = positionIn(snapshot);
  chart.pin(position);
  if (position) pins += 1;
  byId("reading").textContent = position
    ? `Pinned: ${position.reading}`
    : snapshot.json.text.trim()
      ? "No position in that yet."
      : "Try “240 6”, “nw 7” or “1 south of Gull Rock”.";
});

log.addEventListener("input", () => {
  keys += 1;
  editor.write(log.value);
});

function clearLog() {
  log.value = "";
  editor.write("");
  kalam.flush();
}

// ---- Tuning ------------------------------------------------------------------------------------------------------

const ship = () => SHIPS[station.snapshot().context.call];

function turnTo(element, share) {
  element.setAttribute("transform", `rotate(${share * 360})`);
}

/** Called for every 20 ms frame of sound. Holding the note fills the ring; losing it lets the ring drain. */
function heard(note) {
  const needle = byId("needle");
  needle.style.opacity = note === undefined ? 0.2 : 1;
  if (note !== undefined) turnTo(needle, note);
  if (station?.snapshot().state.name !== "Hailing") return;
  const away = note === undefined ? 1 : Math.abs(((note - ship().pitch + 1.5) % 1) - 0.5);
  held = Math.max(0, held + (away <= IN_TUNE ? 1 : -2));
  byId("hold").style.strokeDashoffset = String(1 - held / HOLD_FRAMES);
  if (held >= HOLD_FRAMES) void station.send(events.tunedIn);
}

dial.addEventListener("input", () => receiver?.turn(Number(dial.value)));

// ---- The message, letter by letter out of the static --------------------------------------------------------------

function receive(message) {
  const page = byId("message");
  const run = ++typing;
  if (calm.matches) {
    page.textContent = message;
    return;
  }
  const start = performance.now();
  const write = () => {
    if (run !== typing) return;
    const clear = Math.floor(((performance.now() - start) / 1000) * LETTERS_PER_SECOND);
    const noise = [...message.slice(clear, clear + 5)].map((letter) =>
      letter === " " ? " " : "#%/=+*"[Math.floor(Math.random() * 6)],
    );
    page.textContent = message.slice(0, clear) + noise.join("");
    if (clear < message.length) requestAnimationFrame(write);
  };
  write();
}

// ---- Orders ------------------------------------------------------------------------------------------------------

/** The last keystroke counts: flush() runs the pending reading before the order goes out. */
async function give(order) {
  const position = positionIn(kalam.flush());
  if (!position) {
    tell("Log a position first. The crew need somewhere to go.");
    log.focus();
    return;
  }
  const { call } = station.snapshot().context;
  if (order === "log") {
    const closed = await station.send(events.answer, { order });
    if (closed.ok) void station.send(events.settled, outcome(call, order, position));
    return;
  }
  const launched = await boats[order].send(events.launch, { ship: call, x: position.x, y: position.y });
  if (!launched.ok) {
    tell(
      `The ${order} is ${boats[order].snapshot().state.name.toLowerCase()}, and cannot launch from there. Wait for it, or send the other boat.`,
    );
    return;
  }
  await station.send(events.answer, { order });
}

function tell(text) {
  byId("notice").textContent = text;
}

// ---- Following the station ---------------------------------------------------------------------------------------

const PANEL_OF = { "Off duty": "briefing", Listening: "quiet", Hailing: "tuning", Copying: "copying", Dawn: "dawn" };

function showPanel(name) {
  for (const panel of panels) panel.hidden = panel.dataset.panel !== name;
}

const arrivals = {
  Listening() {
    typing += 1;
    clearLog();
    tell("");
  },
  Hailing() {
    const { pitch, name, kind } = ship();
    held = 0;
    byId("hold").style.strokeDashoffset = "1";
    byId("caller").textContent = `Someone is calling. A ${kind}, by the sound of it.`;
    byId("message-from").textContent = `${kind} ${name}`;
    turnTo(byId("target"), pitch);
    dial.value = String((pitch + 0.5) % 1);
    receiver.turn(Number(dial.value));
    receiver.call(pitch);
    if (!dial.parentElement.hidden) dial.focus({ preventScroll: true });
  },
  Copying() {
    receiver.call(undefined);
    receive(ship().message);
    log.focus({ preventScroll: true });
  },
  Dawn() {
    void receiver.close();
    const { ships } = station.snapshot().context;
    const good = ships.filter((each) => each.good).length;
    byId("score").textContent =
      good === ships.length ? "All six. Go to bed." : `${good} of ${ships.length}, and the sun is up.`;
    byId("work").textContent =
      `You were heard in ${receiver.frames().toLocaleString("en-GB")} frames of sound. ${keys} keystrokes moved the pin ` +
      `${pins} times. The station and its boats took ${steps.toLocaleString("en-GB")} steps.`;
  },
};

function showShips(ships) {
  for (const list of document.querySelectorAll(".ships")) {
    list.replaceChildren(
      ...ships
        .filter(({ status }) => status !== "waiting")
        .map(({ name, status, good, note }) => {
          const item = document.createElement("li");
          const title = document.createElement("b");
          title.textContent = name;
          item.dataset.good = status === "settled" ? String(good) : "open";
          item.append(
            title,
            ` ${{ calling: "On the radio.", answered: "Help is on its way.", settled: note }[status]}`,
          );
          return item;
        }),
    );
  }
}

function onStationStep(step) {
  steps += 1;
  const { context, state } = station.snapshot();
  document.body.dataset.station = state.name;
  if (step.from !== step.to) {
    const before = document.activeElement;
    showPanel(PANEL_OF[state.name]);
    // On a phone the console is under the chart: bring its top into view.
    if (narrow.matches) byId("console").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
    arrivals[state.name]?.();
    if (state.name === "Listening" && before !== document.body) byId("console").focus({ preventScroll: true });
  }
  if (step.event === events.settled) chart.settle(SHIPS[step.payload.ship], step.payload.good);
  if (step.event.name === "Tick" && state.name === "Listening") chart.settle(SHIPS[context.call], false);
  for (const meter of document.querySelectorAll(".signal")) {
    meter.textContent = `Signal fades in ${context.signal} s`;
    meter.dataset.low = String(context.signal <= 15);
  }
  if (step.event.name !== "Listen" && step.event.name !== "Tick") showShips(context.ships);
}

function onBoatStep(name) {
  steps += 1;
  const { state, context } = boats[name].snapshot();
  byId(`${name}-state`).textContent = state.name;
  for (const button of orders)
    if (button.dataset.order === name) button.dataset.out = String(state.name !== "In harbour");
  const going = {
    Outbound: { x: context.toX, y: context.toY },
    Alongside: { x: context.toX - 1, y: context.toY },
    Homeward: { x: 0, y: 0 },
  };
  chart.boat(name, context, going[state.name]);
}

// ---- A night -----------------------------------------------------------------------------------------------------

function newNight() {
  station = createStation();
  boats = { lifeboat: createBoat("Lifeboat", 1.1, station), tug: createBoat("Tug", 0.7, station) };
  station.subscribe(onStationStep);
  for (const [name, boat] of Object.entries(boats)) {
    boat.subscribe(() => onBoatStep(name));
    void boat.start();
  }
  void station.start();
  steps = 0;
  keys = 0;
  pins = 0;
  chart.clear();
  clearLog();
  document.body.dataset.station = "Off duty";
  showShips([]);
  showPanel("briefing");
}

async function begin(voice) {
  const buttons = [byId("hum"), byId("hand")];
  for (const button of buttons) button.disabled = true;
  byId("trouble").textContent = "";
  try {
    receiver = await openReceiver({
      voice,
      heard,
      failed: () => tell("The receiver has failed. Start the night again."),
    });
    dial.parentElement.hidden = voice;
    byId("tune-help").textContent = voice
      ? "Hum, and slide up or down until the needle sits in the gap. Hold it there. Any octave will do."
      : "Turn the dial until the needle sits in the gap, and hold it there. The arrow keys work too.";
    await station.send(events.begin);
  } catch (error) {
    byId("trouble").textContent =
      error?.name === "NotAllowedError" || error?.name === "NotFoundError"
        ? "The microphone is not available. Use the dial: it plays just the same."
        : `The receiver would not start: ${error?.message ?? error}`;
  } finally {
    for (const button of buttons) button.disabled = false;
  }
}

byId("hum").addEventListener("click", () => void begin(true));
byId("hand").addEventListener("click", () => void begin(false));
byId("again").addEventListener("click", newNight);
for (const button of orders) button.addEventListener("click", () => void give(button.dataset.order));

newNight();
byId("station-rules").textContent = toTable(station.describe());
byId("boat-rules").textContent = toTable(boats.lifeboat.describe());
