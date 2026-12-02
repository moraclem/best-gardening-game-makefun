// The screenshot scenes behind ?shot=start|play|harvest|season. Each one plays
// the real rules forward from a fresh garden with scripted moves, so the frame
// is what a real game looks like and the same seed always gives the same frame.
// The returned view carries what the renderer needs: the screen, the tool in
// hand, the cursor plot and a fixed animation time.

import { CROPS } from './config.js';
import { TOOL_HARVEST, TOOL_SEED, TOOL_WATER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Plant a mixed garden: radishes and tomatoes in bed 1, pumpkins and tomatoes
 * in bed 2, radishes in bed 3 — then water everything and let days pass, so
 * the beds show seeds, sprouts, growing and mature crops side by side.
 */
function plantMixed(garden) {
  const plan = [
    [0, 'radish'], [1, 'tomato'], [2, 'radish'], [3, 'tomato'],
    [4, 'pumpkin'], [5, 'tomato'], [6, 'radish'], [7, 'pumpkin'],
    [8, 'radish'], [9, 'radish'], [10, 'tomato'], [11, 'radish'],
  ];
  for (const [plot, crop] of plan) {
    garden.state.crop = crop;
    garden.plant(plot);
  }
}

function waterAll(garden) {
  for (let plot = 0; plot < 12; plot += 1) garden.water(plot);
}

function endDays(garden, count) {
  for (let i = 0; i < count; i += 1) garden.endDay();
}

const BASE_VIEW = { hover: -1, waterAnim: 0, time: 1200 };

/**
 * Set `garden` to the named scene (start, play, harvest or season; any other
 * name is start) and return the screen to draw and the view to draw it with.
 */
export function stageShot(name, garden) {
  garden.reset();
  // Staging only: a full seed stock and coins, so every planned plot plants.
  garden.state.seeds = { radish: 12, tomato: 12, pumpkin: 12 };
  garden.state.coins = 120;
  if (name === 'play') {
    // A planting and watering moment on day 2: a sprouting pumpkin, a growing
    // tomato, two fresh radish seeds, the watering can over the tomato.
    garden.state.crop = 'pumpkin';
    garden.plant(4);
    garden.state.crop = 'tomato';
    garden.plant(5);
    garden.water(4);
    garden.water(5);
    endDays(garden, 1);
    garden.state.crop = 'radish';
    garden.plant(0);
    garden.plant(1);
    garden.water(0);
    garden.state.tool = TOOL_WATER;
    garden.state.cursor = 5;
    garden.state.message = 'Watered the Tomato. Moisture 75%.';
    return { screen: SCREEN_PLAY, view: { ...BASE_VIEW, cursor: 5, tool: TOOL_WATER, waterAnim: 0.7 } };
  }
  if (name === 'harvest') {
    // A harvest moment: radishes ripe, tomatoes nearly there, the basket full
    // from earlier pickings, the harvest tool in hand.
    plantMixed(garden);
    waterAll(garden);
    endDays(garden, 2);
    waterAll(garden);
    endDays(garden, 1);
    garden.harvest(0);
    garden.harvest(2);
    garden.state.tool = TOOL_HARVEST;
    garden.state.cursor = 8;
    garden.state.message = `Harvested ${CROPS.radish.name} for 14 coins — in-season bonus!`;
    return { screen: SCREEN_PLAY, view: { ...BASE_VIEW, cursor: 8, tool: TOOL_HARVEST } };
  }
  if (name === 'season') {
    // The season's end: thirty days tended, the summary panel over the garden.
    plantMixed(garden);
    waterAll(garden);
    endDays(garden, 2);
    waterAll(garden);
    endDays(garden, 2);
    garden.harvest(0);
    garden.harvest(2);
    garden.harvest(8);
    garden.state.tool = TOOL_SEED;
    garden.state.crop = 'pumpkin';
    for (let day = garden.state.day; day <= 30; day += 1) {
      waterAll(garden);
      garden.endDay();
      if (garden.state.finished) break;
    }
    return { screen: SCREEN_OVER, view: { ...BASE_VIEW, cursor: 0, tool: TOOL_SEED } };
  }
  // start: the cover — day 6, beds at mixed stages, watering can in hand,
  // seed and harvest inventories and the season calendar all on screen.
  plantMixed(garden);
  waterAll(garden);
  endDays(garden, 2);
  waterAll(garden);
  endDays(garden, 3);
  // Two radishes picked and replanted, so the cover shows seeds as well as
  // growing pumpkins and ripe tomatoes.
  garden.harvest(0);
  garden.harvest(9);
  garden.state.crop = 'radish';
  garden.plant(0);
  garden.plant(9);
  garden.state.tool = TOOL_WATER;
  garden.state.cursor = 6;
  garden.state.message = 'Day 6 of 30. Water the thirsty plots.';
  return { screen: SCREEN_PLAY, view: { ...BASE_VIEW, cursor: 6, tool: TOOL_WATER, waterAnim: 0.5 } };
}
