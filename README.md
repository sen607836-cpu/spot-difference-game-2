# Echo Gallery

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/sen607836-cpu/spot-difference-game-2/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/sen607836-cpu/spot-difference-game-2/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

A spot-the-difference game set in a museum after closing time, built for
make.fun's "Make the best spot the difference game" bounty ($100 USDC prize
pool, escrowed). It runs entirely from static files in a desktop browser:
no build step, no dependencies, no network requests, no image or audio
assets — every painting is drawn on canvas at runtime and every sound is
synthesised with WebAudio.

## The idea

Six paintings hang in pairs: **The Original** and **The Echo**. At a glance
the Echo is faithful, but a few details have quietly drifted — the moon
changed phase, a cuckoo stayed home, a potion bottle is missing from its
shelf. Ring every drifted detail before the gallery lights dim.

| # | Painting | Differences | Time |
|---|----------|-------------|------|
| 1 | The Observatory | 6 | 150s |
| 2 | The Clockmaker's Shop | 7 | 150s |
| 3 | The Evening Express | 7 | 140s |
| 4 | The Grand Library | 8 | 140s |
| 5 | The Balloon Festival | 8 | 130s |
| 6 | The Alchemist's Tower | 9 | 120s |

45 differences in all, and the difficulty climbs painting by painting:
more details to find, subtler changes, less time on the clock. Clearing a
painting unlocks the next; stars, best scores and unlocks persist in
`localStorage`.

## Playing

- **Click either painting** where the Echo disagrees with the Original.
  A green ring and tick land on **both** frames at once, the big
  "N to find" counter drops, and the found list names what you spotted.
- A **mirrored crosshair** tracks your pointer on the opposite painting,
  so your eyes can flick between the twins without losing the spot.
- Each painting runs against its own **countdown** with a shrinking
  timer bar; the last ten seconds tick out loud.
- **Combos**: finds in quick succession chain for bonus points
  (150, then +25 per chain step).
- **Hints** (3 per painting, `H`): a golden dashed ring pulses around a
  hiding difference and names it, for 75 points.
- **Wrong clicks** cost 40 points and 4 seconds — no wild clicking.
- Finish early for a **time bonus** (5 points per second left) and up to
  **three stars** per painting.
- Keys: `H` hint, `P` pause, `M` mute, `R` restart, `Esc` back to the
  gallery wall, `1`–`6` pick a painting, `Enter` continue.

## How it is built

- `game/index.html` — the page frame; everything else is canvas.
- `game/src/art.js` — the six paintings. Each is one painter function run
  twice (Original and Echo); only the declared differences branch on which
  side is being painted, so the rest is pixel-identical by construction.
  Seeded pseudo-randomness keeps stars, book spines and flowers stable.
- `game/src/main.js` — state, HUD, markers, crosshair, particles,
  persistence, input, and the built-in self-test.
- `game/src/audio.js` — a tiny WebAudio synth for chimes, knocks, hint
  sparkles and fanfares.
- `main.ts` — the make.fun packaging step: stages `game/` and
  `screenshots/` into the output directory and writes `dossier.json`
  with the vendored library.
- `vendor/makefun-game.ts` — make.fun's library, copied from the kit
  unchanged, as the bounty requires.
- `serve.ts` — a localhost preview server (`node serve.ts`).

## Checking it yourself

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts            # http://localhost:8123
```

Append `?selftest=1` to run the built-in checks: they paint both sides of
every painting offscreen and verify by pixel comparison that each declared
difference is actually visible (and that the sides differ only subtly),
then play through the scoring, hint, pause, clear and fail flows.
`?shot=title|play|library|balloons` stages the deterministic scenes used
for the screenshots in `screenshots/`.

Package exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
