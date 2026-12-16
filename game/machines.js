/**
 * The rules of the game, as three Symlab FSM machines: the station, the lifeboat and the tug. Whether a boat can go is
 * not a flag somewhere: it is whether the boat's machine has a rule for "Launch" in the state it is in.
 */
import { after, event, every, field, finalState, from, machine, state } from "./vendor/fsm/index.js";
import { SHIPS } from "./ships.js";

const SIGNAL_SECONDS = 60;
const QUIET_SECONDS = 3;
const NEAR_ENOUGH = 1;
const SAIL_MS = 100;

function built(result) {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

export const states = {
  offDuty: state("Off duty"),
  listening: state("Listening"),
  hailing: state("Hailing"),
  copying: state("Copying"),
  dawn: finalState("Dawn"),
  harbour: state("In harbour"),
  outbound: state("Outbound"),
  alongside: state("Alongside"),
  homeward: state("Homeward"),
};

export const events = {
  begin: event("Begin the watch"),
  tunedIn: event("Tuned in"),
  /** { order: "lifeboat" | "tug" | "log" } */
  answer: event("Answer"),
  /** { ship, good, note } */
  settled: event("Settled"),
  /** { ship, x, y } */
  launch: event("Launch"),
};

// ---- The station -------------------------------------------------------------------------------------------------

const signal = field("signal");
const quiet = field("quiet");

const shipsLeft = ({ context }) => context.call + 1 < SHIPS.length;
const everyoneSettled = ({ context }) => context.ships.every((ship) => ship.status === "settled");

function nextShip({ context }) {
  context.call += 1;
  context.signal = SIGNAL_SECONDS;
  context.quiet = 0;
  context.ships[context.call].status = "calling";
}

function markAnswered({ context }) {
  context.ships[context.call].status = "answered";
}

function settleShip({ context, payload }) {
  const ship = context.ships[payload.ship];
  ship.status = "settled";
  ship.good = payload.good;
  ship.note = payload.note;
}

function signalFades({ context }) {
  Object.assign(context.ships[context.call], {
    status: "settled",
    good: false,
    note: "The signal faded. Another station heard them.",
  });
}

export function createStation() {
  const { offDuty, listening, hailing, copying, dawn } = states;
  const listen = every(1000, "Listen");
  const tick = every(1000, "Tick");
  return built(
    machine("Station", {
      initial: offDuty,
      context: {
        call: -1,
        signal: 0,
        quiet: 0,
        ships: SHIPS.map(({ name }) => ({ name, status: "waiting", good: false, note: "" })),
      },
      transitions: [
        from(offDuty).on(events.begin).to(listening),
        from(listening)
          .on(listen)
          .when(quiet.atMost(QUIET_SECONDS - 1))
          .do(quiet.add(1)),
        from(listening).on(listen).when(shipsLeft).do(nextShip).to(hailing),
        from(listening).on(listen).when(everyoneSettled).to(dawn),
        from(hailing).on(events.tunedIn).to(copying),
        from(hailing, copying).on(tick).when(signal.above(1)).do(signal.subtract(1)),
        from(hailing, copying).on(tick).do(signalFades).to(listening),
        from(copying).on(events.answer).do(markAnswered).to(listening),
        from(listening, hailing, copying).on(events.settled).do(settleShip),
      ],
    }),
  );
}

// ---- The boats ---------------------------------------------------------------------------------------------------

function moveToward(context, x, y) {
  const dx = x - context.x;
  const dy = y - context.y;
  const left = Math.hypot(dx, dy);
  const share = Math.min(1, context.step / left);
  context.x += dx * share;
  context.y += dy * share;
}

const atTarget = ({ context }) => Math.hypot(context.toX - context.x, context.toY - context.y) <= context.step;
const atHome = ({ context }) => Math.hypot(context.x, context.y) <= context.step;
const sailOut = ({ context }) => moveToward(context, context.toX, context.toY);
const sailHome = ({ context }) => moveToward(context, 0, 0);
const moorUp = ({ context }) => Object.assign(context, { x: 0, y: 0, ship: -1 }) && undefined;
const setCourse = ({ context, payload }) =>
  Object.assign(context, { ship: payload.ship, toX: payload.x, toY: payload.y }) && undefined;

/** What becomes of a ship when `order` is given with the pin at `x, y`. */
export function outcome(ship, order, { x, y }) {
  const { name, needs, good, wrongBoat } = SHIPS[ship];
  const miles = Math.hypot(SHIPS[ship].x - x, SHIPS[ship].y - y);
  if (miles > NEAR_ENOUGH) {
    const note =
      order === "log"
        ? `Logged in the wrong place, by ${miles.toFixed(1)} miles.`
        : `Empty sea. The ${name} was ${miles.toFixed(1)} miles away.`;
    return { ship, good: false, note };
  }
  if (order === needs) return { ship, good: true, note: good };
  return { ship, good: false, note: order === "log" ? "Logged, but they were asking for help." : wrongBoat };
}

/** A boat with its own machine. `knots` is in miles a second: this is a short night. */
export function createBoat(name, knots, station) {
  const { harbour, outbound, alongside, homeward } = states;
  const sail = every(SAIL_MS, "Sail");
  const order = name.toLowerCase();
  const reportBack = ({ context }) =>
    void station.send(events.settled, outcome(context.ship, order, { x: context.toX, y: context.toY }));
  return built(
    machine(name, {
      initial: harbour,
      context: { ship: -1, x: 0, y: 0, toX: 0, toY: 0, step: (knots * SAIL_MS) / 1000 },
      transitions: [
        from(harbour).on(events.launch).do(setCourse).to(outbound),
        from(outbound).on(sail).when(atTarget).do(sailOut, reportBack).to(alongside),
        from(outbound).on(sail).do(sailOut),
        from(alongside).on(after(2500, "Work done")).to(homeward),
        from(homeward).on(sail).when(atHome).do(moorUp).to(harbour),
        from(homeward).on(sail).do(sailHome),
      ],
    }),
  );
}
