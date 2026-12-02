// Every tuning number and colour for Sunny Hollow Garden, in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** A season lasts this many days; the game runs Spring, Summer, Autumn. */
export const SEASON_DAYS = 10;
export const SEASONS = [
  { name: 'Spring', favourite: 'radish', tint: '#7ec850' },
  { name: 'Summer', favourite: 'tomato', tint: '#e8b93c' },
  { name: 'Autumn', favourite: 'pumpkin', tint: '#d97b2e' },
];
export const TOTAL_DAYS = SEASON_DAYS * SEASONS.length;

/** The garden: 3 beds stacked, 4 plots each, laid out left to right. */
export const BEDS = 3;
export const PLOTS_PER_BED = 4;
/** One bed is a soil strip; plots sit inside it with a small margin. */
export const BED = { x: 300, width: 680, height: 120, gap: 16, top: 96 };
export const PLOT = { width: 150, height: 104, gap: 16, margin: 16 };
export const GARDEN = { top: 80, bottom: 508 };
/** Bottom panels: seeds, harvest basket, tools. */
export const PANELS = { top: 540, bottom: 700 };
export const PANEL_SEEDS = { x: 36, width: 564 };
export const PANEL_HARVEST = { x: 616, width: 264 };
export const PANEL_TOOLS = { x: 896, width: 348 };
export const MESSAGE_Y = 524;

/** Plot (bed, slot) to field coordinates. */
export function plotRect(bed, slot) {
  return {
    x: BED.x + PLOT.margin + slot * (PLOT.width + PLOT.gap),
    y: BED.top + bed * (BED.height + BED.gap) + (BED.height - PLOT.height) / 2,
    width: PLOT.width,
    height: PLOT.height,
  };
}
export function plotIndex(bed, slot) {
  return bed * PLOTS_PER_BED + slot;
}

/** Crops: days of watered growth to mature, seed price, sell price, favourite season. */
export const CROPS = {
  radish: {
    name: 'Sunny Radish', short: 'Radish', key: '1',
    growDays: 2, seedPrice: 3, sellPrice: 9, favourite: 'Spring',
    leaf: '#5da83c', fruit: '#e84a5f', sprout: '#8fd45e',
  },
  tomato: {
    name: 'Ember Tomato', short: 'Tomato', key: '2',
    growDays: 4, seedPrice: 8, sellPrice: 26, favourite: 'Summer',
    leaf: '#3f8f3a', fruit: '#e23b2e', sprout: '#7cc24f',
  },
  pumpkin: {
    name: 'Moon Pumpkin', short: 'Pumpkin', key: '3',
    growDays: 6, seedPrice: 18, sellPrice: 60, favourite: 'Autumn',
    leaf: '#4a7d33', fruit: '#f08c1e', sprout: '#93c95a',
  },
};
export const CROP_ORDER = ['radish', 'tomato', 'pumpkin'];

/** Moisture: watered plots dry out; a dry plot does not grow that day. */
export const WATER = {
  add: 55,           // moisture added by one watering
  need: 30,          // moisture a plot needs to grow overnight
  dryLoss: 45,       // moisture lost overnight after a growing day
  idleLoss: 15,      // moisture lost overnight when too dry to grow
  rainAdd: 40,       // moisture rain adds to every plot
};
/** Weather chances, rolled once per day from the seeded random. */
export const WEATHER = [
  { name: 'Sunny', chance: 0.6 },
  { name: 'Rainy', chance: 0.25 },
  { name: 'Cloudy', chance: 0.15 },
];

export const START = { coins: 30, seeds: { radish: 4, tomato: 2, pumpkin: 1 } };
export const BONUS_SELL = 1.5; // favourite crop in its season sells for 50% more

export const PALETTE = {
  backdrop: '#1d2b1a',
  sky: '#a8d8a0',
  skySummer: '#cfe89a',
  skyAutumn: '#e8c890',
  soil: '#6b4a2f',
  soilWet: '#4e3319',
  soilDry: '#8a6a45',
  bedEdge: '#54371f',
  grass: '#5f9e46',
  panel: '#fdf6e3',
  panelEdge: '#c9b98a',
  text: '#2e3a24',
  muted: '#6b7a5e',
  coin: '#f2c94c',
  water: '#4fa8e8',
  highlight: '#fff3b0',
  button: '#7ec850',
  buttonText: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunny-hollow-garden.best';
