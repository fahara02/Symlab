/**
 * Relay Zero — a mission game built from all three Symlab libraries.
 *
 *   Symlab Ison  — real AudioWorklet → Worker → PCM16 capture for the carrier lock.
 *   Symlab Kalam — paint-first editor scheduling for the uplink transmission.
 *   Symlab FSM   — guarded mission state machine, one-second tick and final states.
 *
 * Everything in this page uses the built library code from ./vendor/*; no mocks.
 */
import {
  every,
  event,
  field,
  finalState,
  from,
  guard,
  machine,
  state as fsmState,
} from "./vendor/fsm/index.js";
import { createDraftStore, createKalam } from "./vendor/kalam/index.js";
import { isIsonError, pcm16ToFloat32, prepareCapture } from "./vendor/ison/index.js";

const byId = (id) => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Relay Zero is missing #${id}`);
  return node;
};

const state = {
  mission: null,
  unsubscribeMission: null,
  missionToken: 0,
  missionStartedAt: 0,
  missionEnded: false,
  fsmSteps: 0,
  guardRefusals: 0,
  confirmTimer: null,
  transmitRaf: 0,
  panelBeforeFail: "Standby",
};

const MISSION_SECONDS = 75;
const TRANSMISSIONS = [
  "RELAY ZERO IS BACK ONLINE",
  "ORBIT, THIS IS MISSION CONTROL",
  "CARRIER LOCKED, UPLINK IS YOURS",
  "HOLD THE QUIET BAND",
  "SEND THE LAST SIGNAL HOME",
];
const STATE_ORDER = ["Standby", "Calibrating", "Composing", "Transmitting", "Complete"];
const PANEL_BY_STATE = {
  Standby: "briefing",
  Calibrating: "audio",
  Composing: "compose",
  Transmitting: "transmit",
  Complete: "result",
  Failed: "result",
};

const PHASE_COPY = {
  Standby: ["Standby", "Read the briefing, then start the mission"],
  Calibrating: ["Step 1 of 3 · Lock carrier", "Use your voice or the test signal"],
  Composing: ["Step 2 of 3 · Type message", "Type the phrase in the uplink editor"],
  Transmitting: ["Step 3 of 3 · Sending", "FSM is confirming the uplink"],
  Complete: ["Mission complete", "Uplink restored"],
  Failed: ["Time ran out", "Try the mission again"],
};

const STEP_FOR_PHASE = {
  Standby: 0,
  Calibrating: 1,
  Composing: 2,
  Transmitting: 3,
  Complete: 3,
  Failed: 0,
};

const HERO_COPY = {
  Standby: "STANDBY",
  Calibrating: "CALIBRATING",
  Composing: "COMPOSING",
  Transmitting: "TRANSMITTING",
  Complete: "ONLINE",
  Failed: "LOST",
};

const refs = {
  heroOrbit: byId("hero-orbit"),
  heroStatus: byId("hero-status"),
  hudDot: byId("hud-dot"),
  hudPhase: byId("hud-phase"),
  hudPhaseSub: byId("hud-phase-sub"),
  hudTime: byId("hud-time"),
  hudTimeBar: byId("hud-time-bar"),
  hudStateChip: byId("hud-state-chip"),
  resetMission: byId("reset-mission"),
  stageCard: byId("stage-card"),
  stepStrip: byId("step-strip"),

  panelBriefing: byId("panel-briefing"),
  panelAudio: byId("panel-audio"),
  panelCompose: byId("panel-compose"),
  panelTransmit: byId("panel-transmit"),
  panelResult: byId("panel-result"),
  startMission: byId("start-mission"),

  audioScope: byId("audio-scope"),
  audioSourceLabel: byId("audio-source-label"),
  audioStatusText: byId("audio-status-text"),
  audioEngineStatus: byId("audio-engine-status"),
  audioRms: byId("audio-rms"),
  audioPeak: byId("audio-peak"),
  audioLevelFill: byId("audio-level-fill"),
  audioLevelNeedle: byId("audio-level-needle"),
  audioLockValue: byId("audio-lock-value"),
  audioLockFill: byId("audio-lock-fill"),
  audioHint: byId("audio-hint"),
  audioMicBtn: byId("audio-mic-btn"),
  audioToneBtn: byId("audio-tone-btn"),
  audioError: byId("audio-error"),
  audioFrames: byId("audio-frames"),
  audioRate: byId("audio-rate"),
  audioSamples: byId("audio-samples"),
  audioSource: byId("audio-source"),

  targetPhrase: byId("target-phrase"),
  targetProgress: byId("target-progress"),
  editor: byId("uplink-editor"),
  editorShell: byId("uplink-editor").closest(".editor-shell"),
  editorChars: byId("editor-chars"),
  transmitBtn: byId("transmit-btn"),
  autotypeBtn: byId("autotype-btn"),
  composeError: byId("compose-error"),
  matchPercent: byId("match-percent"),
  matchLabel: byId("match-label"),
  matchBar: byId("match-bar"),
  derivedWords: byId("derived-words"),
  derivedCorrect: byId("derived-correct"),
  derivedRevision: byId("derived-revision"),
  derivedDelivery: byId("derived-delivery"),
  draftState: byId("draft-state"),
  composeFlush: byId("compose-flush"),
  kEdits: byId("k-edits"),
  kPaint: byId("k-paint"),
  kDerived: byId("k-derived"),
  kCoalesced: byId("k-coalesced"),

  transmitBar: byId("transmit-bar"),
  transmitStatus: byId("transmit-status"),
  transmitProgress: byId("transmit-progress"),

  resultEyebrow: byId("result-eyebrow"),
  resultTitle: byId("result-title"),
  resultCopy: byId("result-copy"),
  resultRank: byId("result-rank"),
  resultRankLabel: byId("result-rank-label"),
  resultTime: byId("result-time"),
  resultRemaining: byId("result-remaining"),
  resultFrames: byId("result-frames"),
  resultSamples: byId("result-samples"),
  resultEdits: byId("result-edits"),
  resultDerived: byId("result-derived"),
  resultCoalesced: byId("result-coalesced"),
  resultFlush: byId("result-flush"),
  resultFsmSteps: byId("result-fsm-steps"),
  resultRefusals: byId("result-refusals"),
  replayBtn: byId("replay-btn"),

  fsmStateChip: byId("fsm-state-chip"),
  stateRail: byId("state-rail"),
  fsmState: byId("fsm-state"),
  fsmSteps: byId("fsm-steps"),
  fsmTimeLeft: byId("fsm-time-left"),
  fsmRefusals: byId("fsm-refusals"),
  fsmLogCount: byId("fsm-log-count"),
  fsmLog: byId("fsm-log"),

  teleIsonFrames: byId("tele-ison-frames"),
  teleIsonSamples: byId("tele-ison-samples"),
  teleIsonRate: byId("tele-ison-rate"),
  teleIsonStatus: byId("tele-ison-status"),
  teleKalamEdits: byId("tele-kalam-edits"),
  teleKalamPaint: byId("tele-kalam-paint"),
  teleKalamDerived: byId("tele-kalam-derived"),
  teleKalamCoalesced: byId("tele-kalam-coalesced"),
  teleKalamFlush: byId("tele-kalam-flush"),
  teleFsmState: byId("tele-fsm-state"),
  teleFsmSteps: byId("tele-fsm-steps"),
  teleFsmRemaining: byId("tele-fsm-remaining"),
  teleFsmRefusals: byId("tele-fsm-refusals"),
};

const panels = {
  briefing: refs.panelBriefing,
  audio: refs.panelAudio,
  compose: refs.panelCompose,
  transmit: refs.panelTransmit,
  result: refs.panelResult,
};

function showPanel(name) {
  for (const [key, panel] of Object.entries(panels)) panel.hidden = key !== name;
}

/* -------------------------------------------------------------------------- */
/* Mission state machine — Symlab FSM                                         */
/* -------------------------------------------------------------------------- */

const startMissionEvent = event("Start mission");
const carrierLockedEvent = event("Carrier locked");
const transmitEvent = event("Transmit uplink");
const confirmedEvent = event("Uplink confirmed");
const tickEvent = every(1000, "Tick");
const timeLeft = field("timeLeft");
const messageReady = guard("message matches target", ({ payload }) => Boolean(payload?.ready));

const standbyState = fsmState("Standby");
const calibratingState = fsmState("Calibrating");
const composingState = fsmState("Composing");
const transmittingState = fsmState("Transmitting");
const completeState = finalState("Complete");
const failedState = finalState("Failed");

function createMissionMachine() {
  const built = machine("Relay Zero Mission", {
    initial: standbyState,
    context: { timeLeft: MISSION_SECONDS },
    transitions: [
      from(standbyState).on(startMissionEvent).do(timeLeft.set(MISSION_SECONDS)).to(calibratingState),
      from(calibratingState).on(carrierLockedEvent).to(composingState),
      from(composingState).on(transmitEvent).when(messageReady).to(transmittingState),
      from(transmittingState).on(confirmedEvent).to(completeState),
      from(calibratingState, composingState, transmittingState)
        .on(tickEvent)
        .when(timeLeft.above(1))
        .do(timeLeft.subtract(1)),
      from(calibratingState, composingState, transmittingState)
        .on(tickEvent)
        .do(timeLeft.set(0))
        .to(failedState),
    ],
  });
  if (!built.ok) throw new Error(`Mission machine definition failed: ${built.error.message}`);
  return built.value;
}

function currentPhase() {
  return state.mission?.snapshot().state.name ?? "Standby";
}

function formatClock(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

function updateTimer(timeValue) {
  const safe = Math.max(0, Math.min(MISSION_SECONDS, Number(timeValue) || 0));
  refs.hudTime.textContent = formatClock(safe);
  refs.hudTimeBar.style.width = `${(safe / MISSION_SECONDS) * 100}%`;
  refs.hudTimeBar.parentElement.classList.toggle("is-low", safe <= 15);
  refs.fsmTimeLeft.textContent = `${safe}s`;
  refs.teleFsmRemaining.textContent = `${safe}s`;
}

function setPhaseUi(phase) {
  if (phase !== "Failed") state.panelBeforeFail = phase;
  const [title, sub] = PHASE_COPY[phase] ?? PHASE_COPY.Standby;
  refs.hudPhase.textContent = title;
  refs.hudPhaseSub.textContent = sub;
  refs.hudDot.dataset.state = phase;
  refs.hudStateChip.textContent = `FSM · ${phase}`;
  refs.heroOrbit.dataset.state = phase.toLowerCase();
  refs.heroStatus.textContent = HERO_COPY[phase] ?? "STANDBY";
  refs.fsmState.textContent = phase;
  refs.fsmStateChip.textContent = phase;
  refs.teleFsmState.textContent = phase;

  const failed = phase === "Failed";
  const activeIndex = failed ? STATE_ORDER.indexOf(state.panelBeforeFail) + 1 : STATE_ORDER.indexOf(phase);
  for (const item of refs.stateRail.querySelectorAll("li")) {
    const itemState = item.dataset.state;
    const itemIndex = STATE_ORDER.indexOf(itemState);
    item.classList.toggle("is-active", !failed && itemState === phase);
    item.classList.toggle("is-done", activeIndex > -1 && itemIndex < activeIndex);
  }

  const stepPhase = failed ? state.panelBeforeFail : phase;
  const currentStep = STEP_FOR_PHASE[stepPhase] ?? 0;
  for (const item of refs.stepStrip.querySelectorAll("li")) {
    const step = Number(item.dataset.step);
    const isDone = phase === "Complete" || step < currentStep;
    const isActive = phase !== "Complete" && !failed && step === currentStep;
    item.classList.toggle("is-done", isDone);
    item.classList.toggle("is-active", isActive);
  }
}

function scrollStageIntoView() {
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  refs.stageCard.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}

function updateFsmCounts() {
  refs.fsmSteps.textContent = String(state.fsmSteps);
  refs.teleFsmSteps.textContent = String(state.fsmSteps);
  refs.fsmRefusals.textContent = String(state.guardRefusals);
  refs.teleFsmRefusals.textContent = String(state.guardRefusals);
  refs.fsmLogCount.textContent = `${state.fsmSteps} step${state.fsmSteps === 1 ? "" : "s"}`;
}

function logGame(source, text, kind = "transition") {
  const empty = refs.fsmLog.querySelector(".log-empty");
  if (empty) empty.remove();
  const item = document.createElement("li");
  if (kind === "refusal") item.classList.add("is-refusal");
  else if (kind === "success") item.classList.add("is-success");
  else if (kind === "transition") item.classList.add("is-transition");
  const stamp = document.createElement("span");
  stamp.className = "log-step";
  const elapsed = state.missionStartedAt ? Math.max(0, (performance.now() - state.missionStartedAt) / 1000) : 0;
  stamp.textContent = `${elapsed.toFixed(1)}s`;
  const body = document.createElement("span");
  body.textContent = `${source} · ${text}`;
  item.append(stamp, body);
  refs.fsmLog.prepend(item);
  while (refs.fsmLog.children.length > 40) refs.fsmLog.lastElementChild.remove();
}

function logFsmStep(step) {
  const context = state.mission?.snapshot().context ?? { timeLeft: MISSION_SECONDS };
  const isTick = step.event.name === "Tick" && step.from.name === step.to.name;
  if (step.kind === "start") {
    logGame("FSM", `machine started in ${step.to.name}`, "transition");
    return;
  }
  if (isTick && context.timeLeft > 5 && context.timeLeft % 15 !== 0) return;
  const kind = step.to.name === "Complete" ? "success" : step.to.name === "Failed" ? "refusal" : "transition";
  logGame("FSM", `#${step.revision} ${step.event.name}: ${step.from.name} → ${step.to.name}`, kind);
}

function onFsmStep(step) {
  state.fsmSteps += 1;
  const context = state.mission?.snapshot().context ?? { timeLeft: MISSION_SECONDS };
  updateTimer(context.timeLeft);
  updateFsmCounts();
  logFsmStep(step);

  const to = step.to.name;
  if (step.kind === "start") {
    setPhaseUi(to);
    return;
  }

  const changedState = step.from.name !== to;
  if (!changedState) return;

  setPhaseUi(to);
  if (to === "Calibrating") enterCalibrating();
  else if (to === "Composing") enterComposing();
  else if (to === "Transmitting") enterTransmitting();
  else if (to === "Complete") enterComplete();
  else if (to === "Failed") enterFailed();
}

async function sendEvent(trigger, payload) {
  if (!state.mission) return null;
  const result = payload === undefined ? await state.mission.send(trigger) : await state.mission.send(trigger, payload);
  if (!result.ok) {
    state.guardRefusals += 1;
    updateFsmCounts();
    logGame("FSM", `${trigger.name} refused — ${result.error.message}`, "refusal");
  }
  return result;
}

/* -------------------------------------------------------------------------- */
/* Live telemetry                                                             */
/* -------------------------------------------------------------------------- */

const audioStats = {
  frames: 0,
  samples: 0,
  rate: "—",
  source: "none",
};

const kalamStats = {
  edits: 0,
  paintCalls: 0,
  derivedRuns: 0,
  lastFlushMs: null,
};

function resetStats() {
  audioStats.frames = 0;
  audioStats.samples = 0;
  audioStats.rate = "—";
  audioStats.source = "none";
  kalamStats.edits = 0;
  kalamStats.paintCalls = 0;
  kalamStats.derivedRuns = 0;
  kalamStats.lastFlushMs = null;
  state.fsmSteps = 0;
  state.guardRefusals = 0;
}

function updateTelemetry() {
  refs.teleIsonFrames.textContent = audioStats.frames.toLocaleString();
  refs.teleIsonSamples.textContent = audioStats.samples.toLocaleString();
  refs.teleIsonRate.textContent = audioStats.rate;
  refs.teleKalamEdits.textContent = String(kalamStats.edits);
  refs.teleKalamPaint.textContent = String(kalamStats.paintCalls);
  refs.teleKalamDerived.textContent = String(kalamStats.derivedRuns);
  refs.teleKalamCoalesced.textContent = String(Math.max(0, kalamStats.edits - kalamStats.derivedRuns));
  refs.teleKalamFlush.textContent = kalamStats.lastFlushMs == null ? "—" : `${kalamStats.lastFlushMs.toFixed(2)} ms`;
  refs.teleFsmState.textContent = currentPhase();
  refs.teleFsmSteps.textContent = String(state.fsmSteps);
  refs.teleFsmRefusals.textContent = String(state.guardRefusals);

  refs.audioFrames.textContent = audioStats.frames.toLocaleString();
  refs.audioSamples.textContent = audioStats.samples.toLocaleString();
  refs.audioRate.textContent = audioStats.rate;
  refs.audioSource.textContent = audioStats.source;

  refs.kEdits.textContent = String(kalamStats.edits);
  refs.kPaint.textContent = String(kalamStats.paintCalls);
  refs.kDerived.textContent = String(kalamStats.derivedRuns);
  refs.kCoalesced.textContent = String(Math.max(0, kalamStats.edits - kalamStats.derivedRuns));
  refs.fsmSteps.textContent = String(state.fsmSteps);
  refs.fsmRefusals.textContent = String(state.guardRefusals);
}

/* -------------------------------------------------------------------------- */
/* Phase 01 — Symlab Ison audio capture                                       */
/* -------------------------------------------------------------------------- */

const WAVE_SAMPLES = 3200;
const MIN_RMS = 0.02;
const MAX_RMS = 0.38;
const GAUGE_MAX = 0.5;
const wave = new Float32Array(WAVE_SAMPLES);

let prepared = null;
let isonReady = false;
let audio = createAudioState();
let lockPercent = 0;
let smoothRms = 0;
let lastAudioHint = "";
let paintClassTimer = null;

function createAudioState() {
  return {
    capture: null,
    source: null,
    active: false,
    locked: false,
    stopping: false,
    faulted: false,
    hasSignal: false,
  };
}

function setIsonStatus(teleText, engineText) {
  refs.teleIsonStatus.textContent = teleText;
  refs.audioEngineStatus.textContent = engineText;
}

function armIson() {
  if (prepared) {
    try {
      prepared.dispose();
    } catch {
      // already disposed
    }
  }
  prepared = null;
  isonReady = false;
  setIsonStatus("preparing…", "Ison engine preparing…");
  updateAudioButtons();
  try {
    const candidate = prepareCapture({
      workerUrl: new URL("./vendor/ison/worker.js", import.meta.url),
      workletUrl: new URL("./vendor/ison/worklet.js", import.meta.url),
    });
    prepared = candidate;
    candidate.ready.then(
      () => {
        if (prepared !== candidate) return;
        isonReady = true;
        setIsonStatus("ready", "Ison engine ready — choose a source");
        updateAudioButtons();
      },
      (error) => {
        if (prepared !== candidate) return;
        prepared = null;
        isonReady = false;
        const message = isIsonError(error) ? `${error.code}: ${error.message}` : String(error?.message ?? error);
        setIsonStatus("error", `Ison load failed: ${message}`);
        showAudioError(`Audio engine failed to load: ${message}`);
        updateAudioButtons();
      },
    );
  } catch (error) {
    const message = isIsonError(error) ? `${error.code}: ${error.message}` : String(error?.message ?? error);
    setIsonStatus("error", `Ison load failed: ${message}`);
    showAudioError(`Audio engine failed to start: ${message}`);
  }
}

function updateAudioButtons() {
  const calibrating = currentPhase() === "Calibrating" && !state.missionEnded;
  const busy = audio.active || audio.locked || audio.stopping;
  const disabled = !isonReady || !calibrating || busy;
  refs.audioMicBtn.disabled = disabled;
  refs.audioToneBtn.disabled = disabled;
}

function showAudioError(message) {
  refs.audioError.textContent = message;
  refs.audioError.hidden = false;
}

function clearAudioError() {
  refs.audioError.hidden = true;
  refs.audioError.textContent = "";
}

function setAudioHint(text) {
  if (lastAudioHint === text) return;
  lastAudioHint = text;
  refs.audioHint.textContent = text;
}

async function createMicSource() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser does not provide microphone capture");
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const track = stream.getAudioTracks()[0];
  if (!track) throw new Error("The microphone did not provide an audio track");
  return {
    label: "Live microphone",
    track,
    async dispose() {
      for (const item of stream.getTracks()) item.stop();
    },
  };
}

async function createToneSource() {
  const context = new AudioContext();
  if (context.state === "suspended") await context.resume();
  const destination = context.createMediaStreamDestination();
  const master = context.createGain();
  master.gain.value = 0.2;
  const tones = [
    { freq: 180, gain: 0.55, type: "sine" },
    { freq: 360, gain: 0.22, type: "triangle" },
    { freq: 540, gain: 0.12, type: "sine" },
  ];
  const nodes = [];
  for (const tone of tones) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.type;
    oscillator.frequency.value = tone.freq;
    gain.gain.value = tone.gain;
    oscillator.connect(gain).connect(master);
    oscillator.start();
    nodes.push(oscillator);
  }
  const lfo = context.createOscillator();
  const lfoGain = context.createGain();
  lfo.frequency.value = 1.4;
  lfoGain.gain.value = 0.06;
  lfo.connect(lfoGain).connect(master.gain);
  lfo.start();
  nodes.push(lfo);
  const amplitude = context.createOscillator();
  const amplitudeGain = context.createGain();
  amplitude.frequency.value = 3.1;
  amplitudeGain.gain.value = 0.08;
  amplitude.connect(amplitudeGain).connect(master.gain);
  amplitude.start();
  nodes.push(amplitude);
  master.connect(destination);
  const track = destination.stream.getAudioTracks()[0];
  if (!track) throw new Error("The browser did not create a synthetic audio track");
  return {
    label: "Built-in test signal",
    track,
    async dispose() {
      for (const node of nodes) {
        try {
          node.stop();
        } catch {
          // already stopped
        }
      }
      try {
        await context.close();
      } catch {
        // already closed
      }
    },
  };
}

function resetAudioView() {
  lockPercent = 0;
  smoothRms = 0;
  lastAudioHint = "";
  wave.fill(0);
  clearAudioError();
  refs.audioRms.textContent = "0.000";
  refs.audioPeak.textContent = "0.000";
  refs.audioLevelFill.style.width = "0%";
  refs.audioLevelNeedle.style.left = "0%";
  refs.audioLockValue.textContent = "0%";
  refs.audioLockFill.style.width = "0%";
  refs.audioSourceLabel.textContent = "No source connected";
  refs.audioStatusText.textContent = "Choose a signal source to begin capture.";
  refs.audioHint.textContent = "Press Start microphone and hum steadily, or press Run test signal.";
  drawScope();
}

function renderAudioStats() {
  refs.audioFrames.textContent = audioStats.frames.toLocaleString();
  refs.audioSamples.textContent = audioStats.samples.toLocaleString();
  refs.audioRate.textContent = audioStats.rate;
  refs.audioSource.textContent = audioStats.source;
  refs.teleIsonFrames.textContent = audioStats.frames.toLocaleString();
  refs.teleIsonSamples.textContent = audioStats.samples.toLocaleString();
  refs.teleIsonRate.textContent = audioStats.rate;
}

function appendWave(samples) {
  if (samples.length >= wave.length) {
    wave.set(samples.subarray(samples.length - wave.length));
    return;
  }
  wave.copyWithin(0, samples.length);
  wave.set(samples, wave.length - samples.length);
}

function drawScope() {
  const canvas = refs.audioScope;
  const width = Math.max(280, Math.round(canvas.getBoundingClientRect().width || 920));
  const height = 214;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);

  context.strokeStyle = "rgba(125, 214, 255, 0.22)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, height / 2);
  context.lineTo(width, height / 2);
  context.stroke();

  const hasSignal = audio.hasSignal;
  context.lineWidth = hasSignal ? 1.8 : 1.2;
  context.strokeStyle = hasSignal ? "#39d9ff" : "rgba(53, 215, 255, 0.4)";
  if (hasSignal) {
    context.shadowColor = "rgba(53, 215, 255, 0.65)";
    context.shadowBlur = 8;
  }
  context.beginPath();
  for (let x = 0; x < width; x++) {
    const index = Math.floor((x / Math.max(1, width - 1)) * (wave.length - 1));
    const value = hasSignal ? (wave[index] ?? 0) : 0;
    const y = height / 2 - value * (height * 0.42);
    if (x === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.stroke();
  context.shadowBlur = 0;
}

function handleAudioEvent(audioEvent, token) {
  if (token !== state.missionToken) return;
  if (audioEvent.type === "frame") {
    if (audio.locked) return;
    const samples = pcm16ToFloat32(audioEvent.pcm, audioEvent.samples);
    let sum = 0;
    let peak = 0;
    for (const sample of samples) {
      sum += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
    }
    const rms = Math.sqrt(sum / Math.max(1, samples.length));
    smoothRms = audio.hasSignal ? smoothRms * 0.72 + rms * 0.28 : rms;
    audio.hasSignal = true;
    appendWave(samples);
    drawScope();

    audioStats.frames += 1;
    audioStats.samples += audioEvent.samples;
    renderAudioStats();

    const level = Math.min(1, smoothRms / GAUGE_MAX);
    refs.audioRms.textContent = smoothRms.toFixed(3);
    refs.audioPeak.textContent = peak.toFixed(3);
    refs.audioLevelFill.style.width = `${level * 100}%`;
    refs.audioLevelNeedle.style.left = `${level * 100}%`;

    if (currentPhase() === "Calibrating" && audio.active && !audio.locked && !audio.stopping) {
      const quiet = smoothRms < MIN_RMS;
      const hot = smoothRms > MAX_RMS;
      const inBand = !quiet && !hot;
      if (inBand) {
        lockPercent = Math.min(100, lockPercent + 1.15);
        setAudioHint("Carrier locking — keep the signal steady in the green band!");
      } else {
        lockPercent = Math.max(0, lockPercent - 0.3);
        setAudioHint(
          quiet
            ? "Too quiet — hum louder (or press Run test signal)."
            : "Too loud — ease back into the green band.",
        );
      }
      refs.audioLockValue.textContent = `${Math.round(lockPercent)}%`;
      refs.audioLockFill.style.width = `${lockPercent}%`;
      if (lockPercent >= 100) void completeCarrierLock(token);
    }
    return;
  }

  if (audioEvent.type === "error") {
    if (token !== state.missionToken || audio.locked || audio.stopping) return;
    void handleAudioFault(new Error(audioEvent.message));
    return;
  }

  if (audioEvent.type === "end") {
    logGame("Ison", `capture drained · ${audioEvent.samples.toLocaleString()} samples`, "transition");
  }
}

async function handleAudioFault(error) {
  const session = audio;
  if (!session || session.faulted || session.locked) return;
  session.faulted = true;
  const token = state.missionToken;
  const message = isIsonError(error) ? `${error.code}: ${error.message}` : String(error?.message ?? error);
  logGame("Ison", `capture fault — ${message}`, "refusal");
  refs.audioStatusText.textContent = "Capture fault — retry the signal.";
  showAudioError(`Capture fault: ${message}`);
  await stopAudioFor(session);
  if (token !== state.missionToken) return;
  if (!prepared) armIson();
  updateAudioButtons();
}

async function stopAudioFor(session) {
  if (!session) return;
  session.active = false;
  session.stopping = true;
  const capture = session.capture;
  session.capture = null;
  if (capture) {
    try {
      await capture.stop();
    } catch {
      // the session already settled
    }
  }
  const source = session.source;
  session.source = null;
  if (source) {
    try {
      await source.dispose();
    } catch {
      // source already closed
    }
  }
  session.stopping = false;
}

async function startAudio(kind) {
  if (!prepared || audio.active || audio.locked || audio.stopping) return;
  if (currentPhase() !== "Calibrating" || state.missionEnded) return;
  const token = state.missionToken;
  const session = audio;
  clearAudioError();
  session.active = true;
  session.faulted = false;
  session.hasSignal = false;
  smoothRms = 0;
  updateAudioButtons();
  refs.audioStatusText.textContent = kind === "mic" ? "Requesting microphone…" : "Starting test signal…";
  logGame("Ison", `start requested · source=${kind === "mic" ? "microphone" : "test signal"}`, "transition");

  let source = null;
  try {
    source = kind === "mic" ? await createMicSource() : await createToneSource();
    if (token !== state.missionToken) {
      await source.dispose();
      return;
    }
    const preparation = prepared;
    prepared = null;
    isonReady = false;
    const capture = await preparation.start(source.track, {
      frameMs: 20,
      bufferMs: 120,
      onEvent: (audioEvent) => handleAudioEvent(audioEvent, token),
    });
    if (token !== state.missionToken) {
      try {
        await capture.stop();
      } catch {
        // already settled
      }
      await source.dispose();
      return;
    }
    session.capture = capture;
    session.source = source;
    session.active = true;
    session.stopping = false;
    audioStats.rate = `${capture.contextRate.toLocaleString()} Hz`;
    audioStats.source = kind === "mic" ? "microphone" : "test tone";
    refs.audioRate.textContent = audioStats.rate;
    refs.audioSource.textContent = audioStats.source;
    refs.audioSourceLabel.textContent = source.label;
    refs.audioStatusText.textContent = "Capturing — hold the signal in the green band.";
    setAudioHint("Hum or say “aaaah” steadily for about 2 seconds — keep the needle in the green band.");
    setIsonStatus("capturing", `Ison capturing · ${capture.contextRate.toLocaleString()} Hz · 20 ms frames`);
    logGame("Ison", `capturing ${source.label} at ${capture.contextRate.toLocaleString()} Hz`, "success");
    void capture.done.catch((error) => {
      if (token !== state.missionToken || session.locked || session.stopping || session.faulted) return;
      void handleAudioFault(error);
    });
  } catch (error) {
    if (token !== state.missionToken) return;
    session.active = false;
    session.capture = null;
    if (session.source) {
      try {
        await session.source.dispose();
      } catch {
        // already closed
      }
      session.source = null;
    }
    if (source) {
      try {
        await source.dispose();
      } catch {
        // already closed
      }
    }
    if (!prepared) armIson();
    const message = isIsonError(error) ? `${error.code}: ${error.message}` : String(error?.message ?? error);
    refs.audioStatusText.textContent = "Capture did not start. Try again or use the test signal.";
    showAudioError(`Could not start capture: ${message}`);
    logGame("Ison", `start failed — ${message}`, "refusal");
    updateAudioButtons();
  }
}

async function completeCarrierLock(token) {
  if (audio.locked) return;
  const session = audio;
  session.locked = true;
  session.active = false;
  lockPercent = 100;
  smoothRms = 0;
  refs.audioLockValue.textContent = "100%";
  refs.audioLockFill.style.width = "100%";
  refs.audioStatusText.textContent = "Carrier locked ✓ — next step: type the message below.";
  setAudioHint("Carrier locked ✓ — next step: type the message in the editor below.");
  logGame("Ison", "carrier lock reached 100%", "success");
  await stopAudioFor(session);
  if (token !== state.missionToken) return;
  updateAudioButtons();
  await sendEvent(carrierLockedEvent);
}

function enterCalibrating() {
  state.missionStartedAt = performance.now();
  showPanel("audio");
  resetAudioView();
  updateAudioButtons();
  if (!prepared && !isonReady) armIson();
  if (isonReady) setIsonStatus("ready", "Ison engine ready — choose a source");
  scrollStageIntoView();
}

/* -------------------------------------------------------------------------- */
/* Phase 02 — Symlab Kalam editor scheduling                                  */
/* -------------------------------------------------------------------------- */

class TextEditorLike {
  constructor(initialText = "") {
    this.state = {
      doc: { id: 0, text: initialText },
      selection: { from: initialText.length, to: initialText.length },
    };
    this.listeners = new Set();
  }

  on(_event, listener) {
    this.listeners.add(listener);
    return listener;
  }

  off(_event, listener) {
    this.listeners.delete(listener);
    return listener;
  }

  getJSON() {
    return { text: this.state.doc.text };
  }

  updateSelection(from, to) {
    this.state = { ...this.state, selection: { from, to } };
  }

  updateValue(text, from, to) {
    if (text === this.state.doc.text) {
      this.updateSelection(from, to);
      return false;
    }
    this.state = {
      doc: { id: this.state.doc.id + 1, text },
      selection: { from, to },
    };
    for (const listener of [...this.listeners]) listener({ transaction: { docChanged: true } });
    return true;
  }
}

let kalam = null;
let draftStore = null;
let editorLike = null;
let kalamCleanups = [];
let currentTarget = "";
let autoTypeToken = 0;
let autotyping = false;

function normalizePhrase(value) {
  return String(value).toUpperCase().replace(/\s+/g, " ").trim();
}

function pickTarget() {
  const previous = currentTarget;
  const options = TRANSMISSIONS.filter((phrase) => phrase !== previous);
  return options[Math.floor(Math.random() * options.length)] ?? TRANSMISSIONS[0];
}

function showComposeError(message) {
  refs.composeError.textContent = message;
  refs.composeError.hidden = false;
}

function clearComposeError() {
  refs.composeError.hidden = true;
  refs.composeError.textContent = "";
}

function evaluateText(text) {
  const normalized = normalizePhrase(text);
  const exact = normalized.length > 0 && normalized === currentTarget;
  let prefix = 0;
  const upper = normalized;
  while (prefix < upper.length && prefix < currentTarget.length && upper[prefix] === currentTarget[prefix]) prefix += 1;
  const words = normalized ? normalized.split(" ").filter(Boolean).length : 0;
  const percent = exact ? 100 : Math.round((prefix / Math.max(1, currentTarget.length)) * 100);
  return {
    text,
    normalized,
    exact,
    prefix,
    percent,
    words,
    chars: text.length,
  };
}

function updateKalamStats() {
  refs.kEdits.textContent = String(kalamStats.edits);
  refs.kPaint.textContent = String(kalamStats.paintCalls);
  refs.kDerived.textContent = String(kalamStats.derivedRuns);
  refs.kCoalesced.textContent = String(Math.max(0, kalamStats.edits - kalamStats.derivedRuns));
  refs.teleKalamEdits.textContent = String(kalamStats.edits);
  refs.teleKalamPaint.textContent = String(kalamStats.paintCalls);
  refs.teleKalamDerived.textContent = String(kalamStats.derivedRuns);
  refs.teleKalamCoalesced.textContent = String(Math.max(0, kalamStats.edits - kalamStats.derivedRuns));
  refs.teleKalamFlush.textContent = kalamStats.lastFlushMs == null ? "—" : `${kalamStats.lastFlushMs.toFixed(2)} ms`;
}

function buildTargetProgress() {
  refs.targetProgress.replaceChildren();
  for (const char of currentTarget) {
    const tile = document.createElement("span");
    tile.className = char === " " ? "target-char is-space" : "target-char";
    tile.textContent = char === " " ? "·" : char;
    refs.targetProgress.append(tile);
  }
}

function renderKalamSnapshot(snapshot, result, delivery) {
  refs.matchPercent.textContent = `${result.percent}%`;
  refs.matchBar.style.width = `${result.percent}%`;
  if (result.exact) refs.matchLabel.textContent = "100% match — press Enter or click Send transmission";
  else if (!result.normalized) refs.matchLabel.textContent = "Waiting for keystrokes — click the Type here box";
  else if (currentTarget.startsWith(result.normalized)) {
    refs.matchLabel.textContent = `On target · ${currentTarget.length - result.normalized.length} character${
      currentTarget.length - result.normalized.length === 1 ? "" : "s"
    } to go`;
  } else refs.matchLabel.textContent = "Off target — fix the red character or backspace";
  refs.derivedWords.textContent = String(result.words);
  refs.derivedCorrect.textContent = `${result.prefix} / ${currentTarget.length}`;
  refs.derivedRevision.textContent = String(snapshot.revision);
  refs.derivedDelivery.textContent = delivery ? (delivery.flushed ? "flush" : "scheduled") : "initial";
  refs.editorChars.textContent = `${result.chars} chars`;

  const tiles = refs.targetProgress.children;
  for (let index = 0; index < tiles.length; index += 1) {
    const tile = tiles[index];
    const ok = result.exact || index < result.prefix;
    const bad =
      !ok &&
      index === result.prefix &&
      result.normalized.length > result.prefix &&
      result.normalized[index] !== currentTarget[index];
    tile.classList.toggle("is-ok", ok);
    tile.classList.toggle("is-bad", bad);
  }
  refs.transmitBtn.classList.toggle("is-ready", result.exact);
  refs.editorShell.classList.toggle("is-complete", result.exact);
  if (result.exact) refs.editorShell.classList.remove("is-waiting");
}

function handleKalamDerived(snapshot, delivery) {
  kalamStats.derivedRuns += 1;
  const result = snapshot.memo("match", () => evaluateText(snapshot.json.text));
  renderKalamSnapshot(snapshot, result, delivery);
  updateKalamStats();
  if (delivery.flushed) logGame("Kalam", `flush settled revision ${snapshot.revision}`, "transition");
}

function setupKalam() {
  cleanupKalam();
  currentTarget = pickTarget();
  refs.targetPhrase.textContent = currentTarget;
  buildTargetProgress();
  refs.editor.value = "";
  refs.editor.disabled = false;
  refs.editorShell.classList.remove("is-typing", "is-error", "is-complete");
  refs.editorShell.classList.add("is-waiting");
  refs.editorChars.textContent = "0 chars";
  refs.matchPercent.textContent = "0%";
  refs.matchLabel.textContent = "Waiting for keystrokes — click the Type here box";
  refs.matchBar.style.width = "0%";
  refs.derivedWords.textContent = "0";
  refs.derivedCorrect.textContent = `0 / ${currentTarget.length}`;
  refs.derivedRevision.textContent = "0";
  refs.derivedDelivery.textContent = "initial";
  refs.draftState.textContent = "idle";
  refs.composeFlush.textContent = "—";
  refs.transmitBtn.classList.remove("is-ready");
  clearComposeError();
  kalamStats.edits = 0;
  kalamStats.paintCalls = 0;
  kalamStats.derivedRuns = 0;
  kalamStats.lastFlushMs = null;
  updateKalamStats();

  editorLike = new TextEditorLike("");
  kalam = createKalam(editorLike, {
    quietMs: 45,
    deadlineMs: 130,
    normalize(raw) {
      return { text: typeof raw?.text === "string" ? raw.text : "" };
    },
    onFailure(failure) {
      logGame("Kalam", `contained ${failure.phase} failure`, "refusal");
    },
  });
  draftStore = createDraftStore({
    initial: "",
    onFailure() {
      logGame("Kalam", "draft store contained a failure", "refusal");
    },
  });

  kalamCleanups.push(
    draftStore.bind(kalam, (_current, snapshot) => snapshot.json.text),
  );
  kalamCleanups.push(
    draftStore.subscribe((_value, delivery) => {
      refs.draftState.textContent = delivery.flushed ? "flushed" : "synced";
    }),
  );
  kalamCleanups.push(
    kalam.subscribe("paint", (transaction) => {
      kalamStats.paintCalls += 1;
      if (transaction.docChanged) {
        refs.editorShell.classList.add("is-typing");
        if (paintClassTimer) clearTimeout(paintClassTimer);
        paintClassTimer = setTimeout(() => refs.editorShell.classList.remove("is-typing"), 140);
      }
      updateKalamStats();
    }),
  );
  kalamCleanups.push(
    kalam.subscribe("derived", (snapshot, delivery) => handleKalamDerived(snapshot, delivery)),
  );
  const initial = kalam.snapshot();
  renderKalamSnapshot(initial, evaluateText(initial.json.text), null);
}

function cleanupKalam() {
  autoTypeToken += 1;
  autotyping = false;
  if (paintClassTimer) {
    clearTimeout(paintClassTimer);
    paintClassTimer = null;
  }
  for (const cleanup of kalamCleanups) {
    try {
      cleanup();
    } catch {
      // cleanup is best-effort
    }
  }
  kalamCleanups = [];
  if (kalam) {
    try {
      kalam.destroy();
    } catch {
      // already destroyed
    }
    kalam = null;
  }
  draftStore = null;
  editorLike = null;
  if (refs.transmitBtn) refs.transmitBtn.disabled = false;
  if (refs.autotypeBtn) refs.autotypeBtn.disabled = false;
}

function handleEditorInput() {
  if (!editorLike || currentPhase() !== "Composing" || state.missionEnded) return;
  const value = refs.editor.value;
  const from = refs.editor.selectionStart ?? value.length;
  const to = refs.editor.selectionEnd ?? value.length;
  if (value === editorLike.state.doc.text) {
    editorLike.updateSelection(from, to);
    return;
  }
  kalamStats.edits += 1;
  clearComposeError();
  refs.editorShell.classList.remove("is-waiting", "is-complete");
  editorLike.updateValue(value, from, to);
  refs.editorChars.textContent = `${value.length} chars`;
  updateKalamStats();
}

async function autoType() {
  if (!editorLike || autotyping || currentPhase() !== "Composing" || state.missionEnded) return;
  autotyping = true;
  const token = state.missionToken;
  const autoToken = ++autoTypeToken;
  refs.autotypeBtn.disabled = true;
  refs.transmitBtn.disabled = true;
  clearComposeError();
  refs.editor.value = "";
  handleEditorInput();
  for (const char of currentTarget) {
    if (token !== state.missionToken || autoToken !== autoTypeToken) break;
    refs.editor.value += char;
    handleEditorInput();
    await new Promise((resolve) => setTimeout(resolve, 22));
  }
  if (token !== state.missionToken || autoToken !== autoTypeToken) return;
  autotyping = false;
  refs.autotypeBtn.disabled = false;
  refs.transmitBtn.disabled = false;
  logGame("Kalam", `auto-typed ${currentTarget.length} characters · derived lane settled`, "transition");
}

async function transmitMessage() {
  if (!kalam || currentPhase() !== "Composing" || state.missionEnded) return;
  clearComposeError();
  const started = performance.now();
  const snapshot = kalam.flush();
  const flushMs = performance.now() - started;
  kalamStats.lastFlushMs = flushMs;
  const result = snapshot.memo("match", () => evaluateText(snapshot.json.text));
  renderKalamSnapshot(snapshot, result, { flushed: true });
  refs.composeFlush.textContent = `${flushMs.toFixed(2)} ms`;
  refs.derivedDelivery.textContent = "flush";
  updateKalamStats();
  logGame("Kalam", `flush settled revision ${snapshot.revision} in ${flushMs.toFixed(2)} ms`, "transition");

  if (!result.exact) {
    refs.editorShell.classList.add("is-error");
    setTimeout(() => refs.editorShell.classList.remove("is-error"), 300);
    logGame("Kalam", "transmission does not match the target phrase yet", "refusal");
    const refused = await sendEvent(transmitEvent, { ready: false, chars: result.chars });
    showComposeError(
      refused?.ok
        ? "Transmission incomplete — match the target phrase exactly."
        : `FSM refused Transmit: ${refused?.error?.message ?? "message does not match the target"}`,
    );
    return;
  }

  const accepted = await sendEvent(transmitEvent, { ready: true, chars: result.chars });
  if (!accepted?.ok) {
    showComposeError(`FSM refused Transmit: ${accepted?.error?.message ?? "guard said no"}`);
  }
}

function enterComposing() {
  showPanel("compose");
  setupKalam();
  scrollStageIntoView();
  setTimeout(() => {
    if (currentPhase() === "Composing" && !state.missionEnded) refs.editor.focus({ preventScroll: true });
  }, 160);
  logGame("Kalam", "carrier locked · editor ready · paint and derived lanes subscribed", "transition");
}

/* -------------------------------------------------------------------------- */
/* Phase 03 — transmitting and result                                         */
/* -------------------------------------------------------------------------- */

function enterTransmitting() {
  showPanel("transmit");
  refs.transmitBar.style.width = "0%";
  refs.transmitProgress.textContent = "0%";
  refs.transmitStatus.textContent = "Routing through the quiet band…";
  cleanupKalam();
  scrollStageIntoView();
  const token = state.missionToken;
  const startedAt = performance.now();
  const duration = 1500;
  if (state.transmitRaf) cancelAnimationFrame(state.transmitRaf);
  const draw = (now) => {
    if (token !== state.missionToken) return;
    const progress = Math.min(1, (now - startedAt) / duration);
    const percent = Math.round(progress * 100);
    refs.transmitBar.style.width = `${percent}%`;
    refs.transmitProgress.textContent = `${percent}%`;
    refs.transmitStatus.textContent =
      progress < 0.34
        ? "Routing through the quiet band…"
        : progress < 0.72
          ? "Packet crossing the relay…"
          : "Waiting for confirmation…";
    if (progress < 1) {
      state.transmitRaf = requestAnimationFrame(draw);
      return;
    }
    state.transmitRaf = 0;
    state.confirmTimer = setTimeout(() => {
      state.confirmTimer = null;
      if (token !== state.missionToken) return;
      logGame("FSM", "antenna confirmation received", "success");
      void sendEvent(confirmedEvent);
    }, 180);
  };
  state.transmitRaf = requestAnimationFrame(draw);
}

function fillResult(success) {
  const phase = currentPhase();
  const remaining = state.mission?.snapshot().context.timeLeft ?? 0;
  const elapsed = state.missionStartedAt ? Math.max(0, (performance.now() - state.missionStartedAt) / 1000) : 0;
  const coalesced = Math.max(0, kalamStats.edits - kalamStats.derivedRuns);
  let rank = "C";
  let label = "Win by a thread";
  if (!success) {
    rank = "F";
    label = "Signal lost";
  } else if (remaining >= 45) {
    rank = "S";
    label = "Legendary operator";
  } else if (remaining >= 30) {
    rank = "A";
    label = "Clean signal";
  } else if (remaining >= 15) {
    rank = "B";
    label = "Steady hand";
  }

  refs.panelResult.dataset.result = success ? "success" : "failure";
  refs.resultEyebrow.textContent = success ? "Mission complete" : "Mission failed";
  refs.resultTitle.textContent = success ? "Uplink restored" : "Signal lost";
  refs.resultCopy.textContent = success
    ? "The relay is back online. Here is how the mission went while Ison, Kalam and FSM ran the show."
    : `The mission clock hit zero during ${state.panelBeforeFail}. Reset and try again — the relay is still waiting.`;
  refs.resultRank.textContent = rank;
  refs.resultRankLabel.textContent = label;
  refs.resultTime.textContent = `${elapsed.toFixed(1)}s`;
  refs.resultRemaining.textContent = `${remaining}s`;
  refs.resultFrames.textContent = audioStats.frames.toLocaleString();
  refs.resultSamples.textContent = audioStats.samples.toLocaleString();
  refs.resultEdits.textContent = String(kalamStats.edits);
  refs.resultDerived.textContent = String(kalamStats.derivedRuns);
  refs.resultCoalesced.textContent = String(coalesced);
  refs.resultFlush.textContent = kalamStats.lastFlushMs == null ? "—" : `${kalamStats.lastFlushMs.toFixed(2)} ms`;
  refs.resultFsmSteps.textContent = String(state.fsmSteps);
  refs.resultRefusals.textContent = String(state.guardRefusals);
}

function enterComplete() {
  state.missionEnded = true;
  cleanupKalam();
  showPanel("result");
  fillResult(true);
  updateFsmCounts();
  updateTelemetry();
  scrollStageIntoView();
}

function enterFailed() {
  state.missionEnded = true;
  cleanupKalam();
  const oldAudio = audio;
  audio = createAudioState();
  void stopAudioFor(oldAudio);
  showPanel("result");
  fillResult(false);
  updateFsmCounts();
  updateTelemetry();
  scrollStageIntoView();
}

/* -------------------------------------------------------------------------- */
/* Lifecycle and wiring                                                       */
/* -------------------------------------------------------------------------- */

async function newMission({ autoStart = false } = {}) {
  state.missionToken += 1;
  const token = state.missionToken;
  if (state.confirmTimer) {
    clearTimeout(state.confirmTimer);
    state.confirmTimer = null;
  }
  if (state.transmitRaf) {
    cancelAnimationFrame(state.transmitRaf);
    state.transmitRaf = 0;
  }
  if (state.unsubscribeMission) {
    try {
      state.unsubscribeMission();
    } catch {
      // already detached
    }
    state.unsubscribeMission = null;
  }
  cleanupKalam();
  const oldAudio = audio;
  audio = createAudioState();
  await stopAudioFor(oldAudio);
  if (state.missionToken !== token) return;
  if (!prepared) armIson();

  resetStats();
  state.mission = null;
  state.missionEnded = false;
  state.missionStartedAt = 0;
  refs.fsmLog.innerHTML = '<li class="log-empty">Mission machine starting…</li>';
  resetAudioView();
  refs.editor.value = "";
  refs.panelResult.dataset.result = "success";
  updateTimer(MISSION_SECONDS);
  updateFsmCounts();
  updateTelemetry();

  const nextMission = createMissionMachine();
  state.mission = nextMission;
  state.unsubscribeMission = nextMission.subscribe(onFsmStep);
  const started = await nextMission.start();
  if (state.missionToken !== token) return;
  if (!started.ok) {
    logGame("FSM", `start failed — ${started.error.message}`, "refusal");
    return;
  }
  setPhaseUi("Standby");
  showPanel("briefing");
  if (autoStart) await sendEvent(startMissionEvent);
}

function wireEvents() {
  refs.startMission.addEventListener("click", () => {
    if (currentPhase() !== "Standby" || state.missionEnded) return;
    void sendEvent(startMissionEvent);
  });
  refs.resetMission.addEventListener("click", () => void newMission({ autoStart: false }));
  refs.replayBtn.addEventListener("click", () => void newMission({ autoStart: true }));
  refs.audioMicBtn.addEventListener("click", () => void startAudio("mic"));
  refs.audioToneBtn.addEventListener("click", () => void startAudio("tone"));
  refs.editor.addEventListener("input", handleEditorInput);
  refs.editor.addEventListener("keyup", () => {
    if (!editorLike) return;
    const from = refs.editor.selectionStart ?? refs.editor.value.length;
    const to = refs.editor.selectionEnd ?? from;
    editorLike.updateSelection(from, to);
  });
  refs.editor.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!autotyping) void transmitMessage();
    }
  });
  refs.transmitBtn.addEventListener("click", () => void transmitMessage());
  refs.autotypeBtn.addEventListener("click", () => void autoType());
  window.addEventListener("resize", drawScope);
  window.addEventListener("beforeunload", () => {
    cleanupKalam();
    if (prepared) {
      try {
        prepared.dispose();
      } catch {
        // already disposed
      }
    }
    void stopAudioFor(audio);
  });
}

armIson();
wireEvents();
resetAudioView();
setPhaseUi("Standby");
showPanel("briefing");
updateTimer(MISSION_SECONDS);
updateFsmCounts();
updateTelemetry();
void newMission({ autoStart: false });
