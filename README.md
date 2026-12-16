<p align="center">
  <img src="assets/symlab-banner.png" alt="Symlab — Foundational infrastructure libraries" width="100%" />
</p>

<h1 align="center">Symlab</h1>

<p align="center">
  <strong>A collection of small, focused TypeScript libraries for building reliable applications.</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/org/fhr-den"><img src="https://img.shields.io/badge/npm-@fhr--den-0bb5e0?style=for-the-badge&logo=npm&logoColor=white" alt="npm organization @fhr-den" /></a>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/libraries-3-0f2f56?style=for-the-badge" alt="3 libraries" />
</p>

## Design philosophy

Symlab starts from a simple question: what if the foundational pieces we depend on were small enough to read in one
sitting, strict enough to trust under failure, and honest enough to document their limits?

We know that similar libraries already exist, and we are not trying to replace them. Symlab exists for a narrower
case: teams that want small, dependency-free, auditable primitives with explicit contracts, deterministic tests and
teaching-quality documentation, built around the same six runtime guarantees.

### Why another library when mature alternatives exist?

- **Auditable over enormous.** A Symlab library is intentionally small. Its public API fits on one screen, its
  internals are layered and its imports are enforced by tooling. You can read the source before you trust it.
- **Guarantees over feature count.** Every Symlab library keeps the same [six guarantees](#the-symlab-six-guarantees):
  nothing throws unexpectedly, it always keeps working, faults do not halt progress, work is atomic, repeatable work is
  idempotent, and operations run one step at a time. Those guarantees are tested by attack, not just advertised.
- **Boundaries are explicit.** Programmer mistakes fail early with typed errors; runtime faults are contained and
  reported through the library's failure channel. Each library documents what it owns and what the caller owns.
- **No hidden runtime stack.** The libraries ship zero runtime dependencies (React is an optional peer for Kalam) and
  do not wrap a framework. They use browser-native and language-native primitives wherever possible.
- **Your hot path stays yours.** Symlab gives you control over scheduling, buffering and ownership instead of hiding
  them behind a large abstraction, so the cost model is visible and benchmarkable.
- **Teaching-quality code is the standard.** Small functions, flat control flow, full names, documented exports,
  strict TypeScript, one-way layer imports and a benchmark next to the implementation are part of the product.

### Why each Symlab library exists

| Library | Familiar alternatives | What Symlab changes | Use an alternative when |
| --- | --- | --- | --- |
| **Symlab FSM** | XState, Robot, statechart engines | Flat UML state machines with a tiny zero-dependency runtime, `Result`-based errors, six attack-tested guarantees, a Mermaid/table description API and a live browser microwave lab. | You need hierarchical/parallel/history statecharts, actor orchestration, visual statechart editors or a large plugin ecosystem. |
| **Symlab Kalam** | TipTap/ProseMirror `useEditorState`, React transitions alone, generic schedulers | A paint-first two-lane contract for ProseMirror/TipTap: synchronous paint work, deferred/coalesced derived work with a deadline, one frozen snapshot/memo per revision, a draft store owned outside React, optional React peer and an injected scheduler. | You need a general application state manager, undo/history framework or graph editor; Kalam is deliberately focused on the editor keystroke-to-paint path. |
| **Symlab Ison** | Browser `MediaRecorder`/raw Web Audio capture, cloud streaming SDKs | A zero-dependency 16 kHz PCM16 capture contract with a stateful resampler, pooled buffers transferred from AudioWorklet to Worker, bounded backpressure, explicit track ownership/drain semantics and typed protocol failures. | You need compressed recording containers, VAD/ASR orchestration or provider SDK features; Ison owns capture bytes, not transcription or media files. |

### Shared engineering principles

Every library under Symlab follows the same rules:

1. **The same six guarantees** apply to every library, adapted to its domain and verified under its `tests/guarantees/`
   or `test/guarantees/` folder.
2. **Small layers, downward imports.** Core contracts never import runtime code; cycles are refused by checks and lint.
3. **Typed boundary, contained runtime.** Invalid inputs fail early with a typed error (`FsmError`, `KalamError`,
   `IsonError`); failures inside handlers, hosts or schedulers are reported without crashing the surrounding work.
4. **Immutable shared state, explicit ownership.** Snapshots and drafts are copied or frozen; audio buffers, tracks and
   worklets have one documented owner and one cleanup path.
5. **Time and environment are injected.** Clocks/schedulers and protocol ports are contracts, so behaviour is tested
   with virtual time and simulated hosts instead of sleeps and mocks.
6. **Evidence lives in the repo.** Attack tests, benchmarks, compatibility tooling and architecture notes ship with the
   code; a claim without a test or benchmark is treated as unfinished.
7. **Documentation is part of the API.** Every library explains its model, failure modes, limits and benchmark results.

### When Symlab is not the right choice

Symlab is deliberately not a one-size-fits-all platform. If your application needs the full feature surface of a large
statechart engine, a complete editor framework, media containers/transcoding, or an enterprise integration suite, use
the mature ecosystem built for that. Symlab is for cases where a small, explicit, well-tested primitive is easier to
reason about than a larger dependency, and where the cost of understanding and owning the code matters.

The aim is not to have the most libraries. It is to have a small set of foundational pieces that behave the way we wish
all infrastructure behaved.

## Quick start

### 1. Install the library you need

```sh
npm install @fhr-den/symlab-fsm
```

Or install the whole collection:

```sh
npm install @fhr-den/symlab-fsm @fhr-den/symlab-kalam @fhr-den/symlab-ison
```

### 2. Open the guide for that library

| Library | Install | Start here |
| --- | --- | --- |
| Symlab FSM | `npm install @fhr-den/symlab-fsm` | [Your first machine](https://github.com/fahara02/symlab-fsm#1-your-first-machine) · [Live microwave lab](https://fahara02.github.io/symlab-fsm/) |
| Symlab Kalam | `npm install @fhr-den/symlab-kalam` | [Quick start](https://github.com/fahara02/symlab-kalam#quick-start) &middot; [Live Kalam lab](https://fahara02.github.io/symlab-kalam/) |
| Symlab Ison | `npm install @fhr-den/symlab-ison` | [Quick start](https://github.com/fahara02/symlab-ison#quick-start) &middot; [Live Ison lab](https://fahara02.github.io/symlab-ison/) |

### 3. Clone the source with every submodule

```sh
git clone --recurse-submodules https://github.com/fahara02/Symlab.git
```

## Libraries

<table>
  <tr>
    <td align="center" width="33%">
      <a href="https://github.com/fahara02/symlab-fsm">
        <img src="assets/symlab-fsm-logo.png" alt="Symlab FSM" width="150" />
      </a>
      <h3>Symlab FSM</h3>
      <p>UML state machines in TypeScript, with a microwave example, a browser teaching lab and readability tools.</p>
      <p><code>npm install @fhr-den/symlab-fsm</code></p>
      <p>
        <a href="https://www.npmjs.com/package/@fhr-den/symlab-fsm"><img src="https://img.shields.io/npm/v/@fhr-den/symlab-fsm?style=flat-square&color=0bb5e0" alt="Symlab FSM on npm" /></a>
        <a href="https://fahara02.github.io/symlab-fsm/"><img src="https://img.shields.io/badge/demo-live-0f2f56?style=flat-square" alt="Live demo" /></a>
      </p>
    </td>
    <td align="center" width="33%">
      <a href="https://github.com/fahara02/symlab-kalam">
        <img src="assets/symlab-kalam-logo.png" alt="Symlab Kalam" width="150" />
      </a>
      <h3>Symlab Kalam</h3>
      <p>Paint-first keystroke scheduling for ProseMirror/TipTap editors: derived work deferred, coalesced and read once.</p>
      <p><code>npm install @fhr-den/symlab-kalam</code></p>
      <p>
        <a href="https://www.npmjs.com/package/@fhr-den/symlab-kalam"><img src="https://img.shields.io/npm/v/@fhr-den/symlab-kalam?style=flat-square&color=0bb5e0" alt="Symlab Kalam on npm" /></a>
        <a href="https://fahara02.github.io/symlab-kalam/"><img src="https://img.shields.io/badge/demo-live-0f2f56?style=flat-square" alt="Live Kalam lab" /></a>
      </p>
    </td>
    <td align="center" width="33%">
      <a href="https://github.com/fahara02/symlab-ison">
        <img src="assets/symlab-ison-logo.png" alt="Symlab Ison" width="150" />
      </a>
      <h3>Symlab Ison</h3>
      <p>Low-latency browser PCM capture for speech streams.</p>
      <p><code>npm install @fhr-den/symlab-ison</code></p>
      <p>
        <a href="https://www.npmjs.com/package/@fhr-den/symlab-ison"><img src="https://img.shields.io/npm/v/@fhr-den/symlab-ison?style=flat-square&color=0bb5e0" alt="Symlab Ison on npm" /></a>
        <a href="https://fahara02.github.io/symlab-ison/"><img src="https://img.shields.io/badge/demo-live-0f2f56?style=flat-square" alt="Live Ison lab" /></a>
      </p>
    </td>
  </tr>
</table>

## Benchmarks

Latest measured results on Node `v24.14.0` (`win32 x64`). Each library README has the full table; run `npm run bench`
in a library folder to reproduce.

| Library | Highlights |
| --- | --- |
| **Symlab FSM** | ~3.4 µs per event median; 5.8 KB per machine with shared model; 0.1 KB per kept keyed request |
| **Symlab Kalam** | 6.7M–8.8M draft updates/s; 27,954 `shareEqual` ops/s on a 100-line draft; 274,202 derived batches/s with 10 subscribers; 81.7M memo reads/s; ~0.86 KB/store |
| **Symlab Ison** | ~144M PCM samples/s decode; ~56M quantize samples/s; ~127× realtime 48→16 kHz resample; 7.3M pool cycles/s; 16.4M protocol guard checks/s; ~180 B/pool |

Numbers are indicative single-run measurements and vary with host load. FSM also reports memory with
`npm run bench:memory`; benchmarks measure library/processing paths, not browser paint or audio I/O.

## The Symlab six guarantees

Every Symlab library keeps the same six guarantees. Each library documents them in its README and keeps attack tests
under its `test/guarantees/` or `tests/guarantees/` folder.

| Guarantee | Promise |
| --- | --- |
| **Nothing throws** | A failure is reported through the library's typed error/result channel; an unexpected fault never escapes as an uncaught crash. |
| **Always keeps working** | After any contained fault the next operation runs normally; pending work is not stranded and nothing waits for ever. |
| **Action faults don't halt** | A failing action, listener or callback is reported, and the surrounding step, stream or cleanup still completes. |
| **Atomic** | Refused or failed work changes nothing shared and never exposes a half-finished result. |
| **Idempotent** | Repeating a request, flush, stop or cleanup has the same effect as doing it once; safe-to-repeat work runs once. |
| **One step at a time** | Operations run in order and complete before the next starts; snapshots never show half a step. |

## Submodules

The library checkouts under this repository are git submodules:

```text
Symlab/
├── symlab-fsm/
├── symlab-kalam/
└── symlab-ison/
```

Clone everything with:

```sh
git clone --recurse-submodules https://github.com/fahara02/Symlab.git
```

Or update existing checkouts with:

```sh
git submodule update --init --recursive
```

To pull the latest commit from each library:

```sh
git submodule update --remote
```

## Adding a library

```sh
git submodule add -b main https://github.com/fahara02/symlab-<name>.git symlab-<name>
```

Each library carries its own `assets/logo.png`, based on the Symlab master logo in `assets/symlab-logo.jpeg`.

## License

MIT © fahara02. See [LICENSE](./LICENSE).
