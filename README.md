<p align="center">
  <img src="assets/symlab-logo.jpeg" alt="Symlab" width="280" />
</p>

<h1 align="center">Symlab</h1>

<p align="center"><strong>Foundational infrastructure libraries</strong></p>

Symlab is a collection of small, focused TypeScript libraries for building reliable applications. Each library lives in its own repository and is included here as a git submodule.

## Libraries

| Library | Package | Description |
| --- | --- | --- |
| [Symlab FSM](https://github.com/fahara02/symlab-fsm) | [`@fhr-den/symlab-fsm`](https://www.npmjs.com/package/@fhr-den/symlab-fsm) | UML state machines in TypeScript, with a microwave example, a browser teaching lab and readability tools. |
| [Symlab Kalam](https://github.com/fahara02/symlab-kalam) | [`@fhr-den/symlab-kalam`](https://www.npmjs.com/package/@fhr-den/symlab-kalam) | Paint-first keystroke scheduling for ProseMirror/TipTap editors: derived work deferred, coalesced and read once. |
| [Symlab Ison](https://github.com/fahara02/symlab-ison) | [`@fhr-den/symlab-ison`](https://www.npmjs.com/package/@fhr-den/symlab-ison) | Low-latency browser PCM capture for speech streams. |

<p align="center">
  <a href="https://github.com/fahara02/symlab-fsm"><img src="https://raw.githubusercontent.com/fahara02/symlab-fsm/main/assets/logo.png" alt="Symlab FSM" width="140" /></a>
  <a href="https://github.com/fahara02/symlab-kalam"><img src="https://raw.githubusercontent.com/fahara02/symlab-kalam/main/assets/logo.png" alt="Symlab Kalam" width="140" /></a>
  <a href="https://github.com/fahara02/symlab-ison"><img src="https://raw.githubusercontent.com/fahara02/symlab-ison/main/assets/logo.png" alt="Symlab Ison" width="140" /></a>
</p>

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
