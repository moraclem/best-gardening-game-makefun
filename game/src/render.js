// Drawing only: the garden's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Crops are drawn in code, one recognisable shape per
// crop at every stage; the season tints the sky and the grass. Text that holds
// a number is rebuilt only when the number changes, so a frame allocates nothing.

import {
  BED, CROPS, CROP_ORDER, FIELD, FONT, MESSAGE_Y, PALETTE, PANELS,
  PANEL_HARVEST, PANEL_SEEDS, PANEL_TOOLS, PLOT, PLOTS_PER_BED, SEASON_DAYS,
  SEASONS, TOTAL_DAYS, WATER,
} from './config.js';
import { STAGE_GROWING, STAGE_MATURE, STAGE_SEED, STAGE_SPROUT, TOOL_HARVEST, TOOL_SEED, TOOL_WATER, stageOfPlot } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD = { height: 80 };
const PANEL = { width: 800, top: 150, line: 34, bottom: 76 };
const CAL_CELL = 24;
const CAL_GAP = 5;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('Coins ');
  const dayLabel = cachedLabel('Day ');
  const bestLabel = cachedLabel('Best score ');
  const scoreLabel = cachedLabel('Score ');
  const earnedLabel = cachedLabel('Earned ');
  const harvestLabel = cachedLabel('Harvests ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawSky(seasonIndex) {
    const sky = [PALETTE.sky, PALETTE.skySummer, PALETTE.skyAutumn][seasonIndex];
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  /** A smiling sun in the garden's sky, drawn after the grass so it shows. */
  function drawSun() {
    context.fillStyle = '#ffd94d';
    context.beginPath();
    context.arc(1180, 130, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#f2b705';
    context.lineWidth = 3;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      context.beginPath();
      context.moveTo(1180 + Math.cos(a) * 42, 130 + Math.sin(a) * 42);
      context.lineTo(1180 + Math.cos(a) * 54, 130 + Math.sin(a) * 54);
      context.stroke();
    }
    context.fillStyle = '#8a6a1f';
    context.beginPath();
    context.arc(1170, 126, 3, 0, Math.PI * 2);
    context.arc(1190, 126, 3, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(1180, 136, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    context.stroke();
  }

  function drawGrass() {
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, HUD.height, FIELD.width, 428);
    // Grass tufts and wildflowers on the margins, left and right of the beds.
    const tufts = [
      [60, 160], [120, 300], [70, 430], [200, 210], [150, 470],
      [1120, 180], [1210, 320], [1140, 450], [1060, 250], [1200, 120],
    ];
    context.strokeStyle = '#4a7d33';
    context.lineWidth = 3;
    for (const [x, y] of tufts) {
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(x + i * 6, y);
        context.quadraticCurveTo(x + i * 8, y - 12, x + i * 12, y - 16);
        context.stroke();
      }
    }
    const flowers = [
      [90, 200, '#ff8fb3'], [230, 420, '#ffd94d'], [1080, 150, '#ffffff'],
      [1150, 380, '#ff8fb3'], [180, 130, '#c9a7ff'], [1030, 470, '#ffd94d'],
    ];
    for (const [x, y, color] of flowers) {
      context.fillStyle = color;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        context.beginPath();
        context.arc(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 4, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#f2b705';
      context.beginPath();
      context.arc(x, y, 4, 0, Math.PI * 2);
      context.fill();
    }
    // A low wooden fence along the bottom of the garden.
    context.fillStyle = '#8a6a45';
    context.fillRect(24, 492, FIELD.width - 48, 8);
    for (let x = 40; x < FIELD.width - 40; x += 64) {
      context.fillRect(x, 470, 10, 30);
    }
  }

  function drawCrop(plot, cx, soilY, time) {
    const crop = CROPS[plot.crop];
    const stage = stageOfPlot(plot);
    const sway = Math.sin(time / 900 + cx) * 2;
    if (stage === STAGE_SEED) {
      context.fillStyle = '#5a3a22';
      context.beginPath();
      context.ellipse(cx, soilY + 6, 12, 5, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = crop.sprout;
      context.beginPath();
      context.arc(cx, soilY, 3, 0, Math.PI * 2);
      context.fill();
      return;
    }
    const leafH = stage === STAGE_SPROUT ? 14 : stage === STAGE_GROWING ? 26 : 34;
    const leafW = stage === STAGE_SPROUT ? 8 : stage === STAGE_GROWING ? 13 : 17;
    // Leaves, fanning out from the soil.
    context.fillStyle = crop.leaf;
    for (const dir of [-1, 0, 1]) {
      context.beginPath();
      context.ellipse(cx + dir * leafW * 0.7 + sway, soilY - leafH / 2, leafW * 0.55, leafH / 2, dir * 0.4, 0, Math.PI * 2);
      context.fill();
    }
    if (plot.crop === 'radish') {
      // A red root shouldering out of the soil, bigger as it matures.
      const r = stage === STAGE_SPROUT ? 7 : stage === STAGE_GROWING ? 12 : 19;
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(cx, soilY + 2, r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(cx - r * 0.35, soilY - r * 0.3, r * 0.25, 0, Math.PI * 2);
      context.fill();
    } else if (plot.crop === 'tomato') {
      const count = stage === STAGE_SPROUT ? 0 : stage === STAGE_GROWING ? 2 : 4;
      for (let i = 0; i < count; i += 1) {
        const fx = cx + (i % 2 === 0 ? -14 : 14) + (i > 1 ? (i === 2 ? -6 : 6) : 0);
        const fy = soilY - 10 - Math.floor(i / 2) * 16;
        context.fillStyle = stage === STAGE_GROWING ? '#e87a5a' : crop.fruit;
        context.beginPath();
        context.arc(fx, fy, stage === STAGE_GROWING ? 6 : 9, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      // Pumpkin: one big fruit resting on the soil, with a curling vine.
      const r = stage === STAGE_SPROUT ? 0 : stage === STAGE_GROWING ? 12 : 22;
      if (r > 0) {
        context.strokeStyle = crop.leaf;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(cx, soilY - 8);
        context.quadraticCurveTo(cx + 22, soilY - 22, cx + 30, soilY - 10);
        context.stroke();
        context.fillStyle = crop.fruit;
        context.beginPath();
        context.arc(cx, soilY - 2, r, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#d97b2e';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(cx - r * 0.4, soilY - r * 0.7);
        context.quadraticCurveTo(cx, soilY, cx + r * 0.4, soilY - r * 0.7);
        context.stroke();
      }
    }
  }

  function drawWateringCan(x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.rotate(-0.25);
    // Body.
    context.fillStyle = '#4fa8e8';
    roundRect(-22, -14, 44, 30, 8);
    context.fill();
    context.fillStyle = '#3d8bc9';
    context.fillRect(-22, 8, 44, 8);
    // Spout.
    context.strokeStyle = '#4fa8e8';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(20, -6);
    context.lineTo(38, -16);
    context.stroke();
    context.fillStyle = '#7cc4f5';
    context.beginPath();
    context.arc(40, -17, 6, 0, Math.PI * 2);
    context.fill();
    // Handle.
    context.strokeStyle = '#3d8bc9';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-22, -10);
    context.quadraticCurveTo(-36, -12, -34, 4);
    context.quadraticCurveTo(-32, 14, -22, 12);
    context.stroke();
    context.restore();
  }

  function drawPlot(plot, bed, slot, view) {
    const x = BED.x + PLOT.margin + slot * (PLOT.width + PLOT.gap);
    const y = BED.top + bed * (BED.height + BED.gap) + (BED.height - PLOT.height) / 2;
    const cx = x + PLOT.width / 2;
    const soilY = y + PLOT.height - 22;
    const wet = plot.moisture / 100;
    context.fillStyle = lerpColor(PALETTE.soilDry, PALETTE.soilWet, wet);
    roundRect(x, y, PLOT.width, PLOT.height, 10);
    context.fill();
    // Furrows in the soil.
    context.strokeStyle = 'rgba(0,0,0,0.18)';
    context.lineWidth = 2;
    for (let i = 1; i <= 3; i += 1) {
      const fy = y + (PLOT.height / 4) * i;
      context.beginPath();
      context.moveTo(x + 10, fy);
      context.lineTo(x + PLOT.width - 10, fy);
      context.stroke();
    }
    if (plot.crop) drawCrop(plot, cx, soilY, view.time);
    // Moisture bar along the bottom of the plot.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(x + 10, y + PLOT.height - 12, PLOT.width - 20, 6, 3);
    context.fill();
    context.fillStyle = wet < 0.3 ? '#e8a13c' : PALETTE.water;
    roundRect(x + 10, y + PLOT.height - 12, (PLOT.width - 20) * wet, 6, 3);
    context.fill();
    // A ripe crop glows so it is easy to spot.
    if (plot.crop && stageOfPlot(plot) === STAGE_MATURE) {
      context.strokeStyle = '#ffd94d';
      context.lineWidth = 3;
      roundRect(x + 2, y + 2, PLOT.width - 4, PLOT.height - 4, 9);
      context.stroke();
      text('Ready!', cx, y - 6, 15, '#fff3b0', 'center', 'bold');
    } else if (plot.crop && plot.moisture < WATER.need) {
      text('thirsty', cx, y - 6, 13, '#ffe1a8', 'center', 'bold');
    }
    // Keyboard cursor and hover outlines.
    const index = bed * PLOTS_PER_BED + slot;
    if (view.cursor === index) {
      context.strokeStyle = PALETTE.highlight;
      context.lineWidth = 4;
      roundRect(x - 3, y - 3, PLOT.width + 6, PLOT.height + 6, 12);
      context.stroke();
    } else if (view.hover === index) {
      context.strokeStyle = 'rgba(255,255,255,0.7)';
      context.lineWidth = 2;
      roundRect(x - 2, y - 2, PLOT.width + 4, PLOT.height + 4, 11);
      context.stroke();
    }
    return { x, y, cx, soilY };
  }

  function drawBeds(state, view) {
    for (let bed = 0; bed < 3; bed += 1) {
      const y = BED.top + bed * (BED.height + BED.gap);
      context.fillStyle = PALETTE.bedEdge;
      roundRect(BED.x, y, BED.width, BED.height, 14);
      context.fill();
      // Wooden sign with the bed's name.
      context.fillStyle = '#a87c4a';
      roundRect(BED.x - 92, y + 38, 80, 44, 8);
      context.fill();
      context.fillStyle = '#5a3a22';
      context.fillRect(BED.x - 58, y + 82, 8, 14);
      text(`Bed ${bed + 1}`, BED.x - 52, y + 66, 17, '#fff6dd', 'center', 'bold');
      for (let slot = 0; slot < PLOTS_PER_BED; slot += 1) {
        drawPlot(state.plots[bed * PLOTS_PER_BED + slot], bed, slot, view);
      }
    }
    // The watering can in hand: drawn over the cursor plot when the tool is water.
    if (view.tool === TOOL_WATER) {
      const bed = Math.floor(view.cursor / PLOTS_PER_BED);
      const slot = view.cursor % PLOTS_PER_BED;
      const x = BED.x + PLOT.margin + slot * (PLOT.width + PLOT.gap) + PLOT.width - 18;
      const y = BED.top + bed * (BED.height + BED.gap) + 16;
      drawWateringCan(x, y, 1);
      if (view.waterAnim > 0) {
        context.fillStyle = `rgba(79,168,232,${view.waterAnim})`;
        for (let i = 0; i < 5; i += 1) {
          const dx = 34 + i * 7;
          const dy = 12 + ((view.time / 12 + i * 18) % 34);
          context.beginPath();
          context.arc(x + dx, y + dy, 3, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
    // Rain streaks while it rains.
    if (state.weather === 'Rainy') {
      context.strokeStyle = 'rgba(180,210,255,0.55)';
      context.lineWidth = 2;
      for (let i = 0; i < 40; i += 1) {
        const rx = (i * 97 + 40) % FIELD.width;
        const ry = (view.time / 8 + i * 53) % 440;
        context.beginPath();
        context.moveTo(rx, 84 + ry);
        context.lineTo(rx - 4, 84 + ry + 12);
        context.stroke();
      }
    }
  }

  function drawHud(state, screen) {
    context.fillStyle = 'rgba(29,43,26,0.92)';
    context.fillRect(0, 0, FIELD.width, HUD.height);
    text('Sunny Hollow Garden', 24, 32, 28, '#fdf6e3', 'left', 'bold');
    text('Plant · Water · Harvest — 30 days, 3 seasons', 24, 58, 14, '#b8c9a8', 'left');
    // Season calendar: the season name and one cell per day of the season.
    const season = SEASONS[Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / SEASON_DAYS))];
    const dayIn = ((state.day - 1) % SEASON_DAYS) + 1;
    const total = SEASON_DAYS * CAL_CELL + (SEASON_DAYS - 1) * CAL_GAP;
    const calX = (FIELD.width - total) / 2;
    text(season.name, calX + total / 2, 24, 18, '#fdf6e3', 'center', 'bold');
    for (let d = 1; d <= SEASON_DAYS; d += 1) {
      const cx = calX + (d - 1) * (CAL_CELL + CAL_GAP);
      const cy = 32;
      context.fillStyle = d < dayIn ? season.tint : d === dayIn ? '#ffd94d' : 'rgba(253,246,227,0.25)';
      roundRect(cx, cy, CAL_CELL, CAL_CELL, 5);
      context.fill();
      text(String(d), cx + CAL_CELL / 2, cy + 17, 13, d === dayIn ? '#2e3a24' : '#fdf6e3', 'center', 'bold');
    }
    text(`Day ${state.day} of ${TOTAL_DAYS} · ${state.weather}`, calX + total / 2, 74, 13, '#b8c9a8', 'center');
    // Coins.
    context.fillStyle = PALETTE.coin;
    context.beginPath();
    context.arc(FIELD.width - 330, 30, 13, 0, Math.PI * 2);
    context.fill();
    text('C', FIELD.width - 330, 35, 15, '#8a6a1f', 'center', 'bold');
    text(coinsLabel(state.coins), FIELD.width - 312, 36, 22, '#fdf6e3', 'left', 'bold');
    // End Day button.
    context.fillStyle = screen === SCREEN_PLAY ? PALETTE.button : '#5a6b52';
    roundRect(FIELD.width - 180, 18, 156, 44, 10);
    context.fill();
    text('End Day  (E)', FIELD.width - 102, 47, 18, PALETTE.buttonText, 'center', 'bold');
  }

  function drawMessage(state) {
    context.textBaseline = 'alphabetic';
    text(state.message, FIELD.width / 2, MESSAGE_Y, 16, '#fdf6e3', 'center', 'italic');
  }

  function drawSeedPanel(state) {
    const x = PANEL_SEEDS.x;
    const w = PANEL_SEEDS.width;
    context.fillStyle = PALETTE.panel;
    roundRect(x, PANELS.top, w, PANELS.bottom - PANELS.top, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, PANELS.top, w, PANELS.bottom - PANELS.top, 12);
    context.stroke();
    text('Seed Inventory', x + 18, PANELS.top + 28, 18, PALETTE.text, 'left', 'bold');
    const inner = x + 16;
    const pw = 168;
    const gap = 12;
    CROP_ORDER.forEach((cropId, i) => {
      const crop = CROPS[cropId];
      const px = inner + i * (pw + gap);
      const py = PANELS.top + 40;
      const selected = state.tool === TOOL_SEED && state.crop === cropId;
      context.fillStyle = selected ? '#fff3b0' : '#f3ead0';
      roundRect(px, py, pw, 96, 10);
      context.fill();
      context.strokeStyle = selected ? '#e8a13c' : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 1;
      roundRect(px, py, pw, 96, 10);
      context.stroke();
      // Seed packet drawing: a little paper packet with the crop's colour.
      context.fillStyle = crop.fruit;
      roundRect(px + 14, py + 12, 34, 40, 5);
      context.fill();
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.moveTo(px + 31, py + 12);
      context.lineTo(px + 22, py + 2);
      context.lineTo(px + 40, py + 2);
      context.closePath();
      context.fill();
      text(crop.name, px + 56, py + 26, 15, PALETTE.text, 'left', 'bold');
      text(`x${state.seeds[cropId]} seeds`, px + 56, py + 46, 14, PALETTE.muted, 'left');
      text(`Key ${crop.key} · ${crop.growDays}d · sells ${crop.sellPrice}c`, px + 14, py + 66, 13, PALETTE.muted, 'left');
      context.fillStyle = '#7ec850';
      roundRect(px + 14, py + 74, pw - 28, 18, 5);
      context.fill();
      text(`Buy one · ${crop.seedPrice} coins`, px + pw / 2, py + 87, 12, '#ffffff', 'center', 'bold');
    });
    text('Click a packet to plant it · B buys one of the selected seed', x + 18, PANELS.bottom - 10, 12, PALETTE.muted, 'left');
  }

  function drawHarvestPanel(state) {
    const x = PANEL_HARVEST.x;
    const w = PANEL_HARVEST.width;
    context.fillStyle = PALETTE.panel;
    roundRect(x, PANELS.top, w, PANELS.bottom - PANELS.top, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, PANELS.top, w, PANELS.bottom - PANELS.top, 12);
    context.stroke();
    text('Harvest Basket', x + 18, PANELS.top + 28, 18, PALETTE.text, 'left', 'bold');
    CROP_ORDER.forEach((cropId, i) => {
      const crop = CROPS[cropId];
      const y = PANELS.top + 56 + i * 30;
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(x + 30, y - 5, 9, 0, Math.PI * 2);
      context.fill();
      text(`${crop.short}: ${state.harvest[cropId]}`, x + 48, y, 16, PALETTE.text, 'left');
    });
    text(earnedLabel(state.earned), x + 18, PANELS.bottom - 14, 14, PALETTE.text, 'left', 'bold');
  }

  function drawToolsPanel(state) {
    const x = PANEL_TOOLS.x;
    const w = PANEL_TOOLS.width;
    context.fillStyle = PALETTE.panel;
    roundRect(x, PANELS.top, w, PANELS.bottom - PANELS.top, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, PANELS.top, w, PANELS.bottom - PANELS.top, 12);
    context.stroke();
    text('Tools — in hand', x + 18, PANELS.top + 28, 18, PALETTE.text, 'left', 'bold');
    const tools = [
      { id: TOOL_SEED, label: 'Seeds', hint: 'keys 1-3', color: '#7ec850' },
      { id: TOOL_WATER, label: 'Water can', hint: 'key W', color: '#4fa8e8' },
      { id: TOOL_HARVEST, label: 'Harvest', hint: 'key H', color: '#e8a13c' },
    ];
    const inner = x + 14;
    const tw = 100;
    const gap = 10;
    tools.forEach((tool, i) => {
      const tx = inner + i * (tw + gap);
      const ty = PANELS.top + 44;
      const active = state.tool === tool.id;
      context.fillStyle = active ? tool.color : '#f3ead0';
      roundRect(tx, ty, tw, 74, 10);
      context.fill();
      context.strokeStyle = active ? '#2e3a24' : PALETTE.panelEdge;
      context.lineWidth = active ? 3 : 1;
      roundRect(tx, ty, tw, 74, 10);
      context.stroke();
      if (tool.id === TOOL_WATER) drawWateringCan(tx + 50, ty + 32, 0.8);
      else if (tool.id === TOOL_SEED) {
        const crop = CROPS[state.crop];
        context.fillStyle = crop.fruit;
        roundRect(tx + 33, ty + 14, 34, 40, 5);
        context.fill();
        context.fillStyle = crop.leaf;
        context.beginPath();
        context.moveTo(tx + 50, ty + 14);
        context.lineTo(tx + 41, ty + 4);
        context.lineTo(tx + 59, ty + 4);
        context.closePath();
        context.fill();
      } else {
        context.fillStyle = '#e8a13c';
        context.beginPath();
        context.arc(tx + 50, ty + 32, 16, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#7ec850';
        context.beginPath();
        context.arc(tx + 50, ty + 18, 5, 0, Math.PI * 2);
        context.fill();
      }
      text(tool.label, tx + tw / 2, ty + 66, 13, active ? '#ffffff' : PALETTE.text, 'center', 'bold');
    });
    const hint = state.tool === TOOL_WATER
      ? 'Watering can — click a plot to water it.'
      : state.tool === TOOL_HARVEST
        ? 'Harvest — click a ripe crop to pick it.'
        : `Seeds — planting ${CROPS[state.crop].name}. Click a plot.`;
    text(hint, x + 18, PANELS.bottom - 12, 12, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt, best) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(29,43,26,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 44, PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 19, PALETTE.muted, 'center');
    }
    if (best !== undefined) text(bestLabel(best), FIELD.width / 2, y + height - 62, 18, PALETTE.text, 'center');
    text(prompt, FIELD.width / 2, y + height - 32, 20, '#b07a1f', 'center', 'bold');
  }

  /** Paint one frame: the garden, then the HUD and panels, or a panel for the screen. */
  function draw(state, screen, best, view) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const seasonIndex = Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / SEASON_DAYS));
    drawSky(seasonIndex);
    drawGrass();
    drawSun();
    drawBeds(state, view);
    drawHud(state, screen);
    drawMessage(state);
    drawSeedPanel(state);
    drawHarvestPanel(state);
    drawToolsPanel(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('Sunny Hollow Garden', [
        'Plant seeds, water them, and harvest before the season turns.',
        'Radish is quick, Tomato pays mid-season, Pumpkin pays big in Autumn.',
        'Crops in their favourite season grow faster and sell for more.',
        'Arrows move · 1 2 3 seeds · W water · H harvest · E ends the day.',
      ], 'Press Space or click to start', best);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden will wait for you.'], 'Press P to resume');
      return;
    }
    if (screen === SCREEN_OVER) {
      const finalScore = state.earned + state.harvested * 10 + state.coins;
      drawPanel('Season Complete!', [
        harvestLabel(state.harvested),
        earnedLabel(state.earned),
        scoreLabel(finalScore),
        `Days tended: ${TOTAL_DAYS} · Seeds planted: ${state.planted} · Waterings: ${state.watered}`,
      ], 'Press Space or click to play again', best);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
