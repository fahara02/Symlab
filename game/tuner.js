/**
 * The receiver. Whatever you tune with, your voice or the hand dial, reaches the game the same way: as 16 kHz PCM
 * frames from Symlab Ison, from which the pitch is measured.
 */
import { pcm16ToFloat32, prepareCapture, sampleRate } from "./vendor/ison/index.js";

const WINDOW = 1024;
const LOWEST = 80;
const HIGHEST = 520;
const QUIETEST = 0.01;
const CLEAREST = 0.8;
/** The note at the top of the dial. One turn of the dial is one octave, so any voice can reach every ship. */
const TOP_NOTE = 220;

/** Where a frequency sits on the dial, from 0 to 1. */
export function dialOf(hertz) {
  const octaves = Math.log2(hertz / TOP_NOTE);
  return octaves - Math.floor(octaves);
}

function similarity(samples, lag) {
  let product = 0;
  let before = 0;
  let after = 0;
  for (let index = 0; index + lag < samples.length; index++) {
    const a = samples[index];
    const b = samples[index + lag];
    product += a * b;
    before += a * a;
    after += b * b;
  }
  return product / Math.sqrt(before * after || 1);
}

/** The pitch of a window of sound in Hz, or undefined when there is no clear note. */
export function pitchOf(samples) {
  let energy = 0;
  for (const sample of samples) energy += sample * sample;
  if (Math.sqrt(energy / samples.length) < QUIETEST) return undefined;
  const shortest = Math.floor(sampleRate / HIGHEST);
  const scores = [];
  for (let lag = shortest; lag <= sampleRate / LOWEST; lag++) scores.push(similarity(samples, lag));
  const best = Math.max(...scores);
  if (best < CLEAREST) return undefined;
  // The first peak nearly as good as the best one: a later peak is the same note, an octave or more down.
  const at = scores.findIndex(
    (score, index) => score > best * 0.93 && score >= (scores[index - 1] ?? 0) && score >= (scores[index + 1] ?? 0),
  );
  if (at < 1) return undefined;
  const [left, middle, right] = [scores[at - 1], scores[at], scores[at + 1] ?? scores[at]];
  const shift = (left - right) / (2 * (left - 2 * middle + right) || 1);
  return sampleRate / (shortest + at + shift);
}

async function microphone() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
  });
  const [track] = stream.getAudioTracks();
  return { track, turn: () => undefined, call: () => undefined, close: () => track.stop() };
}

/** A tone you steer by hand. The ship's own note plays beside it, so the two can be matched by ear. */
async function handDial() {
  const context = new AudioContext();
  await context.resume();
  const out = context.createMediaStreamDestination();
  const speakers = context.createGain();
  speakers.gain.value = 0.05;
  speakers.connect(context.destination);
  const tone = context.createOscillator();
  const level = context.createGain();
  level.gain.value = 0;
  tone.type = "triangle";
  tone.connect(level);
  level.connect(out);
  level.connect(speakers);
  tone.start();
  const ship = context.createOscillator();
  const shipLevel = context.createGain();
  shipLevel.gain.value = 0;
  ship.connect(shipLevel).connect(speakers);
  ship.start();
  const [track] = out.stream.getAudioTracks();
  return {
    track,
    turn: (dial) => tone.frequency.setTargetAtTime(TOP_NOTE * 2 ** dial, context.currentTime, 0.02),
    call: (dial) => {
      const on = dial === undefined ? 0 : 1;
      if (on) ship.frequency.value = TOP_NOTE * 2 ** dial;
      shipLevel.gain.setTargetAtTime(on * 0.8, context.currentTime, 0.1);
      level.gain.setTargetAtTime(on * 0.6, context.currentTime, 0.05);
    },
    close: () => {
      track.stop();
      void context.close();
    },
  };
}

/** Listens from now until `close()`. `heard(dial)` is called for every frame; undefined means no clear note. */
export async function openReceiver({ voice, heard, failed }) {
  const source = voice ? await microphone() : await handDial();
  const recent = new Float32Array(WINDOW);
  let frames = 0;
  let closed = false;
  let capture;

  const onEvent = (event) => {
    if (event.type !== "frame") return;
    const samples = pcm16ToFloat32(event.pcm, event.samples);
    recent.copyWithin(0, samples.length);
    recent.set(samples, WINDOW - samples.length);
    frames += 1;
    const pitch = pitchOf(recent);
    heard(pitch === undefined ? undefined : dialOf(pitch));
  };
  const listen = async () => {
    const prepared = prepareCapture({
      workletUrl: new URL("./vendor/ison/worklet.js", import.meta.url),
      workerUrl: new URL("./vendor/ison/worker.js", import.meta.url),
    });
    capture = await prepared.start(source.track, { bufferMs: 2000, onEvent });
    capture.done.catch((error) => {
      // A stalled page loses the capture, not the night: open another on the same track.
      if (!closed) listen().catch(() => failed(error));
    });
  };
  try {
    await listen();
  } catch (error) {
    source.close();
    throw error;
  }
  return {
    turn: source.turn,
    call: source.call,
    frames: () => frames,
    close: async () => {
      closed = true;
      await capture.stop().catch(() => undefined);
      source.close();
    },
  };
}
