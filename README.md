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
| Symlab Kalam | `npm install @fhr-den/symlab-kalam` | [Quick start](https://github.com/fahara02/symlab-kalam#quick-start) |
| Symlab Ison | `npm install @fhr-den/symlab-ison` | [Quick start](https://github.com/fahara02/symlab-ison#quick-start) |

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
