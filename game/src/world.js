// The garden's rules and state, with no drawing and no browser in it: the
// plots, their crops and moisture, the season calendar, the weather, the seed
// and harvest inventories and the coins. Every action returns an event flag so
// the caller can play a sound or announce it without the world knowing about
// screens or sound. Nothing here allocates after createGarden returns.

import {
  BEDS, BONUS_SELL, CROPS, CROP_ORDER, PLOTS_PER_BED, SEASONS, SEASON_DAYS,
  START, TOTAL_DAYS, WATER, WEATHER,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_BUY = 8;
export const EVENT_DAY = 16;
export const EVENT_SEASON = 32;
export const EVENT_END = 64;
export const EVENT_NONE = 128;

export const TOOL_SEED = 'seed';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';

/** Growth stages a crop shows: 0 seed, 1 sprout, 2 growing, 3 mature. */
export const STAGE_SEED = 0;
export const STAGE_SPROUT = 1;
export const STAGE_GROWING = 2;
export const STAGE_MATURE = 3;

/** Growth stage of a plot's crop, shared by the rules and the renderer. */
export function stageOfPlot(plot) {
  if (!plot.crop) return -1;
  const need = CROPS[plot.crop].growDays;
  if (plot.growth >= need) return STAGE_MATURE;
  if (plot.growth === 0) return STAGE_SEED;
  if (plot.growth * 2 < need) return STAGE_SPROUT;
  return STAGE_GROWING;
}

function makePlot() {
  return { crop: null, growth: 0, moisture: 0 };
}

function rollWeather(random) {
  const roll = random();
  let acc = 0;
  for (const w of WEATHER) {
    acc += w.chance;
    if (roll < acc) return w.name;
  }
  return WEATHER[0].name;
}

export function createGarden(random) {
  const plots = [];
  for (let i = 0; i < BEDS * PLOTS_PER_BED; i += 1) plots.push(makePlot());
  const state = {
    plots,
    day: 1,
    weather: 'Sunny',
    coins: START.coins,
    seeds: { ...START.seeds },
    harvest: { radish: 0, tomato: 0, pumpkin: 0 },
    earned: 0,
    harvested: 0,
    planted: 0,
    watered: 0,
    tool: TOOL_SEED,
    crop: 'radish',
    cursor: 0,
    hover: -1,
    finished: false,
    message: 'Pick a seed packet, then click a plot to plant.',
  };

  function seasonIndex() {
    return Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / SEASON_DAYS));
  }
  function season() {
    return SEASONS[seasonIndex()];
  }
  function dayInSeason() {
    return ((state.day - 1) % SEASON_DAYS) + 1;
  }
  function daysLeft() {
    return TOTAL_DAYS - state.day;
  }
  function isFavourite(cropId) {
    return CROPS[cropId].favourite === season().name;
  }
  function sellPrice(cropId) {
    const base = CROPS[cropId].sellPrice;
    return isFavourite(cropId) ? Math.round(base * BONUS_SELL) : base;
  }
  function stageOf(plot) {
    return stageOfPlot(plot);
  }
  function growthLabel(plot) {
    if (!plot.crop) return 'empty';
    const stage = stageOf(plot);
    return stage === STAGE_MATURE ? 'ready to harvest'
      : `${CROPS[plot.crop].short} · day ${plot.growth + 1} of ${CROPS[plot.crop].growDays}`;
  }

  function plant(plotIndex) {
    const plot = plots[plotIndex];
    if (state.finished) return EVENT_NONE;
    if (plot.crop) {
      state.message = 'That plot is already planted — water it or wait.';
      return EVENT_NONE;
    }
    const cropId = state.crop;
    if (state.seeds[cropId] <= 0) {
      state.message = `No ${CROPS[cropId].short} seeds left — buy more with B.`;
      return EVENT_NONE;
    }
    state.seeds[cropId] -= 1;
    plot.crop = cropId;
    plot.growth = 0;
    plot.moisture = 20;
    state.planted += 1;
    state.message = `Planted ${CROPS[cropId].name}. Water it to help it grow.`;
    return EVENT_PLANT;
  }

  function water(plotIndex) {
    const plot = plots[plotIndex];
    if (state.finished) return EVENT_NONE;
    if (!plot.crop) {
      state.message = 'Nothing planted here — plant a seed first.';
      return EVENT_NONE;
    }
    if (stageOf(plot) === STAGE_MATURE) {
      state.message = 'It is ripe — harvest it instead of watering.';
      return EVENT_NONE;
    }
    plot.moisture = Math.min(100, plot.moisture + WATER.add);
    state.watered += 1;
    state.message = `Watered the ${CROPS[plot.crop].short}. Moisture ${Math.round(plot.moisture)}%.`;
    return EVENT_WATER;
  }

  function harvest(plotIndex) {
    const plot = plots[plotIndex];
    if (state.finished) return EVENT_NONE;
    if (!plot.crop || stageOf(plot) !== STAGE_MATURE) {
      state.message = 'Nothing ripe here yet — wait for it to mature.';
      return EVENT_NONE;
    }
    const cropId = plot.crop;
    const price = sellPrice(cropId);
    state.coins += price;
    state.earned += price;
    state.harvest[cropId] += 1;
    state.harvested += 1;
    plot.crop = null;
    plot.growth = 0;
    plot.moisture = 10;
    state.message = `Harvested ${CROPS[cropId].name} for ${price} coins${isFavourite(cropId) ? ' — in-season bonus!' : ''}.`;
    return EVENT_HARVEST;
  }

  /** Apply the selected tool to a plot; a ripe crop is always harvested on click. */
  function applyTool(plotIndex) {
    const plot = plots[plotIndex];
    if (plot.crop && stageOf(plot) === STAGE_MATURE) return harvest(plotIndex);
    if (state.tool === TOOL_WATER) return water(plotIndex);
    if (state.tool === TOOL_HARVEST) return harvest(plotIndex);
    return plant(plotIndex);
  }

  function buySeed(cropId) {
    if (state.finished) return EVENT_NONE;
    const price = CROPS[cropId].seedPrice;
    if (state.coins < price) {
      state.message = `Not enough coins for ${CROPS[cropId].short} seeds — harvest something first.`;
      return EVENT_NONE;
    }
    state.coins -= price;
    state.seeds[cropId] += 1;
    state.crop = cropId;
    state.tool = TOOL_SEED;
    state.message = `Bought a ${CROPS[cropId].short} seed for ${price} coins.`;
    return EVENT_BUY;
  }

  /** End the day: rain waters, watered crops grow, the calendar moves on. */
  function endDay() {
    if (state.finished) return EVENT_NONE;
    let events = EVENT_DAY;
    const rainy = state.weather === 'Rainy';
    for (const plot of plots) {
      if (!plot.crop) {
        plot.moisture = Math.max(0, plot.moisture - WATER.idleLoss);
        continue;
      }
      if (rainy) plot.moisture = Math.min(100, plot.moisture + WATER.rainAdd);
      const mature = stageOf(plot) === STAGE_MATURE;
      if (mature) {
        plot.moisture = Math.max(0, plot.moisture - WATER.idleLoss);
        continue;
      }
      if (plot.moisture >= WATER.need) {
        plot.growth += isFavourite(plot.crop) ? 2 : 1;
        plot.moisture = Math.max(0, plot.moisture - WATER.dryLoss);
      } else {
        plot.moisture = Math.max(0, plot.moisture - WATER.idleLoss);
      }
    }
    const before = seasonIndex();
    state.day += 1;
    if (state.day > TOTAL_DAYS) {
      state.finished = true;
      state.message = 'The season is over — see how your garden did!';
      return events | EVENT_END;
    }
    state.weather = rollWeather(random);
    if (seasonIndex() !== before) {
      events |= EVENT_SEASON;
      state.message = `${season().name} has arrived — ${CROPS[season().favourite].name} loves this season.`;
    } else {
      state.message = rainy
        ? 'Rain watered the beds overnight.'
        : `Day ${state.day} of ${TOTAL_DAYS}. Water the thirsty plots.`;
    }
    return events;
  }

  function score() {
    return state.earned + state.harvested * 10 + state.coins;
  }

  function reset() {
    for (const plot of plots) {
      plot.crop = null;
      plot.growth = 0;
      plot.moisture = 0;
    }
    state.day = 1;
    state.weather = 'Sunny';
    state.coins = START.coins;
    state.seeds = { ...START.seeds };
    state.harvest = { radish: 0, tomato: 0, pumpkin: 0 };
    state.earned = 0;
    state.harvested = 0;
    state.planted = 0;
    state.watered = 0;
    state.tool = TOOL_SEED;
    state.crop = 'radish';
    state.cursor = 0;
    state.hover = -1;
    state.finished = false;
    state.message = 'Pick a seed packet, then click a plot to plant.';
  }

  return {
    state, reset, plant, water, harvest, applyTool, buySeed, endDay,
    season, seasonIndex, dayInSeason, daysLeft, isFavourite, sellPrice,
    stageOf, growthLabel, score,
    cropIds: CROP_ORDER,
  };
}
