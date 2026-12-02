// Boot and the one loop: input is read every frame, the garden advances when
// the player acts, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and season complete.
//
// ?seed=N fixes the weather rolls. ?shot=start|play|harvest|season (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, CROPS } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BUY, EVENT_DAY, EVENT_END, EVENT_HARVEST, EVENT_NONE, EVENT_PLANT,
  EVENT_SEASON, EVENT_WATER, TOOL_HARVEST, TOOL_SEED, TOOL_WATER,
  createGarden,
} from './world.js';
import {
  ACTION_BUY, ACTION_END_DAY, ACTION_RESTART, createInput, endDayAt,
  packetAt, plotAt, toolAt,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
// Exposed for local play-testing only (the test driver reads the garden's state).
window.__garden = garden;
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden.state, scene.screen, 0, {
      ...scene.view,
      scale: renderer.view.scale,
      x: renderer.view.x,
      y: renderer.view.y,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let lastWaterAt = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function playEvent(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) {
      audio.water();
      lastWaterAt = performance.now();
    }
    if (events & EVENT_HARVEST) {
      audio.harvest();
      audio.coin();
    }
    if (events & EVENT_BUY) audio.buy();
    if (events & EVENT_SEASON) audio.season();
    else if (events & EVENT_DAY) audio.day();
    if (events === EVENT_NONE) audio.error();
  }

  function startGame() {
    garden.reset();
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, harvest when ripe.');
  }

  function endSeason() {
    screen = SCREEN_OVER;
    const score = garden.score();
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(`Season complete. Score ${score}. Best ${best}.`);
  }

  const input = createInput(canvas, {
    moveCursor(code) {
      const state = garden.state;
      const cols = 4;
      if (code === 'ArrowLeft') state.cursor = state.cursor % cols === 0 ? state.cursor + cols - 1 : state.cursor - 1;
      else if (code === 'ArrowRight') state.cursor = state.cursor % cols === cols - 1 ? state.cursor - cols + 1 : state.cursor + 1;
      else if (code === 'ArrowUp') state.cursor = (state.cursor + 8) % 12;
      else if (code === 'ArrowDown') state.cursor = (state.cursor + 4) % 12;
      state.hover = state.cursor;
    },
    selectCrop(cropId) {
      garden.state.crop = cropId;
      garden.state.tool = TOOL_SEED;
      garden.state.message = `Planting ${CROPS[cropId].name}. Click a plot to plant it.`;
    },
    selectTool(tool) {
      garden.state.tool = tool;
      garden.state.message = tool === TOOL_WATER
        ? 'Watering can in hand — click a plot to water it.'
        : tool === TOOL_HARVEST
          ? 'Harvest tool in hand — click a ripe crop to pick it.'
          : 'Seeds in hand — click a plot to plant.';
    },
    confirm() {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) {
        playEvent(garden.applyTool(garden.state.cursor));
        if (garden.state.finished) endSeason();
      }
    },
  });

  function handleClick(point) {
    audio.unlock();
    if (!point) return;
    const state = garden.state;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (endDayAt(point.x, point.y)) {
      playEvent(garden.endDay());
      if (state.finished) endSeason();
      return;
    }
    const tool = toolAt(point.x, point.y);
    if (tool) {
      state.tool = tool;
      state.message = tool === TOOL_WATER
        ? 'Watering can in hand — click a plot to water it.'
        : tool === TOOL_HARVEST
          ? 'Harvest tool in hand — click a ripe crop to pick it.'
          : 'Seeds in hand — click a plot to plant.';
      return;
    }
    const packet = packetAt(point.x, point.y);
    if (packet >= 0) {
      const cropId = garden.cropIds[packet];
      // The bottom strip of a packet is its Buy button; the rest selects it.
      if (point.y >= 654) playEvent(garden.buySeed(cropId));
      else {
        state.crop = cropId;
        state.tool = TOOL_SEED;
        state.message = `Planting ${CROPS[cropId].name}. Click a plot to plant it.`;
      }
      return;
    }
    const plot = plotAt(point.x, point.y);
    if (plot >= 0) {
      state.cursor = plot;
      state.hover = plot;
      playEvent(garden.applyTool(plot));
      if (state.finished) endSeason();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      playEvent(garden.endDay());
      if (garden.state.finished) endSeason();
    }
    if (actions & ACTION_BUY && screen === SCREEN_PLAY) {
      playEvent(garden.buySeed(garden.state.crop));
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_TITLE)) {
      startGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    handleActions();
    handleClick(input.takeClick());
    const hover = input.takeHover();
    if (hover) {
      const plot = plotAt(hover.x, hover.y);
      garden.state.hover = plot;
      if (plot >= 0) garden.state.cursor = plot;
    } else {
      garden.state.hover = -1;
    }
    const waterAnim = lastWaterAt === 0 ? 0 : Math.max(0, 1 - (now - lastWaterAt) / 700);
    renderer.draw(garden.state, screen, best, {
      cursor: garden.state.cursor,
      hover: garden.state.hover,
      tool: garden.state.tool,
      time: now,
      waterAnim,
      scale: renderer.view.scale,
      x: renderer.view.x,
      y: renderer.view.y,
    });
  }

  // Leaving the tab pauses a running game rather than letting a day pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('keydown', (event) => {
    if ((event.code === 'KeyP' || event.code === 'Escape') && !event.repeat) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  });

  announce('Sunny Hollow Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
