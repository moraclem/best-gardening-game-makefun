[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![Rank](https://make.fun/badge/best-gardening-game-20261201-2200/moraclem/best-gardening-game-makefun/rank.svg)](https://make.fun/c/best-gardening-game-20261201-2200)
[![Reward](https://make.fun/badge/best-gardening-game-20261201-2200/moraclem/best-gardening-game-makefun/reward.svg)](https://make.fun/c/best-gardening-game-20261201-2200)

# Sunny Hollow Garden

An original gardening game for desktop browsers. Tend three beds of crops
across 30 days and three seasons — Spring, Summer, Autumn — planting seeds,
watering with the can in hand, and harvesting before the season turns.

## How to play

- **Plant:** pick a seed packet (keys `1` `2` `3` or click), then click a plot.
  `B` buys one more seed of the selected crop.
- **Water:** press `W` (or click the watering can) and click a plot. A plot
  needs moisture to grow overnight — dry plots stall, and rain waters
  everything for free.
- **Harvest:** press `H` and click a ripe crop, or just click any ripe crop.
  Ripe crops glow gold.
- **End the day:** press `E` or click the End Day button. Crops grow, the
  calendar moves on, and the weather rolls for tomorrow.
- **Move:** arrow keys move the plot cursor; `Space` / `Enter` uses the
  current tool on the cursor plot. `P` pauses, `R` restarts after the season.

## The choice that matters

- **Sunny Radish** is fast (2 days) and cheap, but pays little.
- **Ember Tomato** takes 4 days and pays mid.
- **Moon Pumpkin** takes 6 days and pays big.
- Every crop has a favourite season — in season it grows a day faster and
  sells for 50% more. Planting a pumpkin in Spring is a bet on Autumn; a
  radish in Spring is money tomorrow.

## Details

- Static files under `game/`, no build step, no network requests. Serve with
  `node serve.ts` and open http://localhost:8080.
- Art is drawn in code (canvas); sounds are synthesised with WebAudio.
- Screenshots are real renders of the game: `?shot=start|play|harvest|season`
  with `&seed=N` stages each scene deterministically (see `shots.json`).
- The game's own source is split into files with one job each under
  `game/src/`: `config` (tuning), `random` (seeded RNG), `world` (rules),
  `render` (drawing), `input` (keyboard and mouse), `audio` (synth sounds),
  `shots` (screenshot scenes), `main` (boot and loop).
