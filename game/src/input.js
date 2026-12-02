// Keyboard and pointer input. Held arrow keys move the plot cursor; one-shot
// presses (select a crop, pick a tool, buy a seed, end the day) are queued as
// bit flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice. Pointer clicks act at once and also move the
// cursor to the plot under the pointer.

import { BED, FIELD, PANELS, PANEL_SEEDS, PANEL_TOOLS, PLOT, PLOTS_PER_BED } from './config.js';

export const ACTION_END_DAY = 1;
export const ACTION_BUY = 2;
export const ACTION_RESTART = 4;

const CURSOR_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
const CROP_KEYS = { Digit1: 'radish', Digit2: 'tomato', Digit3: 'pumpkin' };
const TOOL_KEYS = { KeyW: 'water', KeyH: 'harvest', KeyS: 'seed' };

/** Which plot (if any) sits at field coordinates (x, y). */
export function plotAt(x, y) {
  for (let bed = 0; bed < 3; bed += 1) {
    for (let slot = 0; slot < PLOTS_PER_BED; slot += 1) {
      const r = {
        x: BED.x + PLOT.margin + slot * (PLOT.width + PLOT.gap),
        y: BED.top + bed * (BED.height + BED.gap) + (BED.height - PLOT.height) / 2,
        width: PLOT.width,
        height: PLOT.height,
      };
      if (x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height) {
        return bed * PLOTS_PER_BED + slot;
      }
    }
  }
  return -1;
}

/** Which seed packet (if any) sits at field coordinates (x, y): 0, 1 or 2. */
export function packetAt(x, y) {
  if (y < PANELS.top || y > PANELS.bottom) return -1;
  const inner = PANEL_SEEDS.x + 16;
  const w = 168;
  const gap = 12;
  for (let i = 0; i < 3; i += 1) {
    const px = inner + i * (w + gap);
    if (x >= px && x < px + w) return i;
  }
  return -1;
}

/** True when the point is on the End Day button in the top bar. */
export function endDayAt(x, y) {
  return x >= FIELD.width - 180 && x < FIELD.width - 24 && y >= 18 && y < 62;
}

/** Which tool button (if any) sits at field coordinates: 'seed', 'water', 'harvest'. */
export function toolAt(x, y) {
  if (y < PANELS.top || y > PANELS.bottom) return null;
  const inner = PANEL_TOOLS.x + 14;
  const w = 100;
  const gap = 10;
  const names = ['seed', 'water', 'harvest'];
  for (let i = 0; i < 3; i += 1) {
    const tx = inner + i * (w + gap);
    if (x >= tx && x < tx + w && y >= PANELS.top + 44 && y < PANELS.top + 118) return names[i];
  }
  return null;
}

export function createInput(target, hooks) {
  let actions = 0;
  let click = null;
  let hover = null;

  function toField(event) {
    const rect = target.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (CURSOR_KEYS.has(event.code)) {
      hooks.moveCursor(event.code);
      event.preventDefault();
      return;
    }
    if (CROP_KEYS[event.code]) {
      hooks.selectCrop(CROP_KEYS[event.code]);
      event.preventDefault();
      return;
    }
    if (TOOL_KEYS[event.code]) {
      hooks.selectTool(TOOL_KEYS[event.code]);
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyE') {
      if (!event.repeat) actions |= ACTION_END_DAY;
      event.preventDefault();
    } else if (event.code === 'KeyB') {
      if (!event.repeat) actions |= ACTION_BUY;
      event.preventDefault();
    } else if (event.code === 'Space' || event.code === 'Enter') {
      hooks.confirm();
      event.preventDefault();
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESTART;
      event.preventDefault();
    }
  });
  // A key released while the tab is hidden never sends keyup: nothing held here
  // needs releasing, but a stuck confirm is cleared on blur all the same.
  window.addEventListener('blur', () => {
    click = null;
  });
  target.addEventListener('pointermove', (event) => {
    hover = toField(event);
  });
  target.addEventListener('pointerleave', () => {
    hover = null;
  });
  target.addEventListener('pointerdown', (event) => {
    click = toField(event);
    event.preventDefault();
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest click's field coordinates, or null when there was none. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** The pointer's current field coordinates, or null when it is away. */
    takeHover() {
      return hover;
    },
  };
}
