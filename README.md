<p align="center">
  <img src="assets/symlab-banner.png" alt="Symlab: foundational infrastructure libraries" width="100%" />
</p>

<h1 align="center">Symlab</h1>

<p align="center"><strong>Three small TypeScript libraries for the parts of an app that must not go wrong.</strong></p>

<p align="center">
  <a href="https://www.npmjs.com/org/fhr-den"><img src="https://img.shields.io/badge/npm-@fhr--den-a1127a" alt="npm organisation @fhr-den" /></a>
  <img src="https://img.shields.io/badge/runtime%20dependencies-0-1b2533" alt="No runtime dependencies" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-1b2533" alt="MIT license" /></a>
</p>

| When you need to                                             | Use                                                   | Play with it                                                    |
| ------------------------------------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------- |
| decide what may happen next, and refuse the rest             | [**FSM**](https://github.com/fahara02/symlab-fsm)     | [Run a microwave](https://fahara02.github.io/symlab-fsm/)       |
| keep an editor quick while a dozen things watch it           | [**Kalam**](https://github.com/fahara02/symlab-kalam) | [Typeset a newspaper](https://fahara02.github.io/symlab-kalam/) |
| turn a microphone into clean PCM, with no sample unexplained | [**Ison**](https://github.com/fahara02/symlab-ison)   | [Cut a record](https://fahara02.github.io/symlab-ison/)         |

Each works alone. None has a runtime dependency.

| [![A microwave and its state diagram](https://raw.githubusercontent.com/fahara02/symlab-fsm/main/assets/lab-preview.jpg)](https://fahara02.github.io/symlab-fsm/) | [![A newspaper typeset as you type](https://raw.githubusercontent.com/fahara02/symlab-kalam/main/assets/lab-preview.jpg)](https://fahara02.github.io/symlab-kalam/) | [![A record cut from audio frames](https://raw.githubusercontent.com/fahara02/symlab-ison/main/assets/lab-preview.jpg)](https://fahara02.github.io/symlab-ison/) |
| :---------------------------------------------------------------------------------------------------------------------------------------------------------------: | :-----------------------------------------------------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------: |
|                                                                        FSM: the microwave                                                                         |                                                                       Kalam: The Late Edition                                                                       |                                                                        Ison: Cut a Record                                                                        |

## Night Watch: all three in one game

<a href="https://fahara02.github.io/Symlab/">
  <img src="assets/symlab-game-preview.jpg" alt="Night Watch: a sea chart at night with a pencil line from the station to a ship in trouble, and the radio operator's log beside it" width="100%" />
</a>

**[Take the watch](https://fahara02.github.io/Symlab/)**, about four minutes. You have the radio at Relay Zero until dawn.
Six ships call. Hum to tune each one in, work out where it is, and send the right boat before the signal fades.

- **Ison** hears your hum, and the needle follows its pitch. No microphone? There is a dial. It goes through the same
  capture.
- **Kalam** paints each letter of your log, then reads the log and moves the pin on the chart. Sending a boat flushes
  first, so a position typed a moment ago still counts.
- **FSM** runs the station and both boats. You cannot send a boat that is at sea, and nobody wrote an `if` to stop you: in
  that state, its machine has no rule for “Launch”.

The game is six short scripts in [`game/`](game), with no framework and no bundler. The rules are in
[`machines.js`](game/machines.js).

## One taste of each

**FSM.** One line per rule, in the order a UML diagram reads.

```ts
from(idle).on(start).when(seconds.above(0)).do(startBeep).to(cooking);
```

**Kalam.** Expensive work runs after the letter is on screen. A save catches up first.

```ts
kalam.subscribe("derived", (snapshot) => updateOutline(snapshot.json));
save(kalam.flush().json);
```

**Ison.** Fifty frames a second, each stamped with the sample it starts at.

```ts
const capture = await startCapture(track, {
  onEvent(event) {
    if (event.type === "frame") send(event.pcm.slice(0, event.samples * 2), event.sampleOffset);
  },
});
```

```sh
npm install @fhr-den/symlab-fsm
npm install @fhr-den/symlab-kalam
npm install @fhr-den/symlab-ison
```

## Six promises, attacked on purpose

All three libraries make the same six promises. Each promise has its own test file, written to break it.

| Promise                      | In plain words                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| **Nothing throws**           | Faults come back as typed results or reports. They do not crash the code around them. |
| **Always keeps working**     | After a fault, the next call runs normally.                                           |
| **Action faults don't halt** | When one of your callbacks fails, the others still run.                               |
| **Atomic**                   | Work that fails leaves no half-changed data behind.                                   |
| **Idempotent**               | Stopping, flushing or cleaning up twice is the same as once.                          |
| **One step at a time**       | Steps finish in order. You never see one half done.                                   |

## When to use something else

| You want                                           | Use                                             |
| -------------------------------------------------- | ----------------------------------------------- |
| nested or parallel states, actors, a visual editor | [XState](https://stately.ai/docs)               |
| a whole editor, not just its timing                | [TipTap](https://tiptap.dev), which Kalam joins |
| an audio file to keep                              | `MediaRecorder`, built into the browser         |

Symlab is for when you would rather read a library than trust it. The sources are short, in layers, and commented for
someone new to them.

## Work on it

The libraries are git submodules, so clone them too:

```sh
git clone --recurse-submodules https://github.com/fahara02/Symlab.git
cd Symlab

# Build each library once; the game uses the built files.
for lib in symlab-fsm symlab-kalam symlab-ison; do (cd $lib && npm ci && npm run build); done

node game/build.mjs    # puts the game in _site/
npx serve _site        # any static server will do
```

| Task                          | Command                                   |
| ----------------------------- | ----------------------------------------- |
| Check a library, as CI does   | `npm run check`, in its folder            |
| Measure it                    | `npm run bench`, in its folder            |
| Fetch submodules after a pull | `git submodule update --init --recursive` |
| Move to each library's latest | `git submodule update --remote`           |

## Licence

MIT © fahara02. See [LICENSE](./LICENSE).
