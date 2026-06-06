import './style.css';
import { SoundPlayer } from './sound';

type Mode = 'focus' | 'short' | 'long';
type PlantType = 'sprout' | 'tulip' | 'sunflower' | 'mushroom' | 'tree';

type Plot = {
  plant: PlantType | null;
  stage: number;
};

type SaveData = {
  sessions: number;
  seeds: number;
  mode: Mode;
  durations: Record<Mode, number>;
  plots: Plot[];
  log: string[];
};

const STORAGE_KEY = 'pixel-pomodoro-garden:v1';
const COLS = 6;
const ROWS = 4;
const PLANT_TYPES: PlantType[] = ['sprout', 'tulip', 'sunflower', 'mushroom', 'tree'];

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const els = {
  sessionsCount: $('sessionsCount'),
  seedCount: $('seedCount'),
  gardenLevel: $('gardenLevel'),
  timeLabel: $('timeLabel'),
  modeLabel: $('modeLabel'),
  timerCanvas: $('timerCanvas') as HTMLCanvasElement,
  gardenCanvas: $('gardenCanvas') as HTMLCanvasElement,
  startPauseBtn: $('startPauseBtn') as HTMLButtonElement,
  resetBtn: $('resetBtn') as HTMLButtonElement,
  completeBtn: $('completeBtn') as HTMLButtonElement,
  soundToggleBtn: $('soundToggleBtn') as HTMLButtonElement,
  clearGardenBtn: $('clearGardenBtn') as HTMLButtonElement,
  focusInput: $('focusInput') as HTMLInputElement,
  shortInput: $('shortInput') as HTMLInputElement,
  longInput: $('longInput') as HTMLInputElement,
  logList: $('logList'),
};

const timerCtx = mustContext(els.timerCanvas);
const gardenCtx = mustContext(els.gardenCanvas);
const sound = new SoundPlayer();

const defaultData = (): SaveData => ({
  sessions: 0,
  seeds: 1,
  mode: 'focus',
  durations: { focus: 25 * 60, short: 5 * 60, long: 15 * 60 },
  plots: Array.from({ length: COLS * ROWS }, () => ({ plant: null, stage: 0 })),
  log: ['Welcome, gardener. Complete a focus session to earn seeds.'],
});

let data = loadData();
let remaining = data.durations[data.mode];
let running = false;
let lastTick = performance.now();

function mustContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

function loadData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw) as SaveData;
    return {
      ...defaultData(),
      ...parsed,
      durations: { ...defaultData().durations, ...parsed.durations },
      plots: Array.isArray(parsed.plots) && parsed.plots.length === COLS * ROWS ? parsed.plots : defaultData().plots,
      log: Array.isArray(parsed.log) ? parsed.log.slice(0, 8) : defaultData().log,
    };
  } catch {
    return defaultData();
  }
}

function saveData(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function level(): number {
  return Math.max(1, Math.floor(data.sessions / 4) + 1);
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function modeName(mode: Mode): string {
  return mode === 'focus' ? 'Focus session' : mode === 'short' ? 'Short break' : 'Long break';
}

function addLog(message: string): void {
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  data.log.unshift(`${time} — ${message}`);
  data.log = data.log.slice(0, 8);
}

function syncInputs(): void {
  els.focusInput.value = String(Math.round(data.durations.focus / 60));
  els.shortInput.value = String(Math.round(data.durations.short / 60));
  els.longInput.value = String(Math.round(data.durations.long / 60));
}

function syncDurationsFromInputs(): void {
  data.durations.focus = clampMinutes(els.focusInput.value, 1, 90) * 60;
  data.durations.short = clampMinutes(els.shortInput.value, 1, 30) * 60;
  data.durations.long = clampMinutes(els.longInput.value, 1, 60) * 60;
  if (!running) remaining = Math.min(remaining, data.durations[data.mode]);
  saveData();
  renderAll();
}

function clampMinutes(value: string, min: number, max: number): number {
  const n = parseInt(value) || min;
  return Math.max(min, Math.min(max, n));
}

function setMode(mode: Mode): void {
  data.mode = mode;
  remaining = data.durations[mode];
  running = false;
  saveData();
  renderAll();
}

function completeCurrentSession(): void {
  if (data.mode === 'focus') {
    data.sessions += 1;
    data.seeds += 1;
    growExistingPlants();
    autoPlantIfPossible();
    addLog(`Focus complete. +1 seed. Garden grew to level ${level()}.`);
    data.mode = data.sessions % 4 === 0 ? 'long' : 'short';
    sound.play('complete');
  } else {
    addLog(`${modeName(data.mode)} complete. Ready for another focus block.`);
    data.mode = 'focus';
    sound.play('break');
  }
  running = false;
  remaining = data.durations[data.mode];
  saveData();
  renderAll();
}

function growExistingPlants(): void {
  for (const plot of data.plots) {
    if (plot.plant && plot.stage < 3) plot.stage += 1;
  }
}

function autoPlantIfPossible(): void {
  if (data.seeds <= 0) return;
  const emptyIndex = data.plots.findIndex((plot) => !plot.plant);
  if (emptyIndex === -1) return;
  plantAt(emptyIndex, true);
}

function plantAt(index: number, silent = false): boolean {
  const plot = data.plots[index];
  if (!plot || plot.plant || data.seeds <= 0) return false;
  const type = PLANT_TYPES[(data.sessions + index) % PLANT_TYPES.length];
  plot.plant = type;
  plot.stage = 0;
  data.seeds -= 1;
  if (!silent) addLog(`Planted a ${type} seed.`);
  saveData();
  renderAll();
  return true;
}

function clearGarden(): void {
  data.plots = defaultData().plots;
  data.seeds += 3;
  addLog('Garden cleared. +3 starter seeds returned.');
  saveData();
  renderAll();
}

function updateSoundToggle(): void {
  const enabled = sound.isEnabled();
  els.soundToggleBtn.textContent = enabled ? 'Sound: On' : 'Sound: Off';
  els.soundToggleBtn.setAttribute('aria-pressed', String(enabled));
}

function drawTimer(): void {
  const ctx = timerCtx;
  const w = els.timerCanvas.width;
  const h = els.timerCanvas.height;
  ctx.clearRect(0, 0, w, h);
  drawPixelCircle(ctx, w / 2, h / 2, 124, '#13251b');
  drawPixelCircle(ctx, w / 2, h / 2, 110, '#1e3a26');

  const total = data.durations[data.mode];
  const progress = total === 0 ? 0 : 1 - remaining / total;
  const blocks = 64;
  const activeBlocks = Math.round(progress * blocks);
  for (let i = 0; i < blocks; i++) {
    const angle = -Math.PI / 2 + (Math.PI * 2 * i) / blocks;
    const x = Math.round(w / 2 + Math.cos(angle) * 118);
    const y = Math.round(h / 2 + Math.sin(angle) * 118);
    ctx.fillStyle = i < activeBlocks ? (data.mode === 'focus' ? '#9be15d' : '#ffd166') : '#30483b';
    ctx.fillRect(x - 4, y - 4, 8, 8);
  }

  drawPixelSun(ctx, 220, 58);
  drawTinyLeaf(ctx, 60, 218, '#76d672');
  drawTinyLeaf(ctx, 226, 226, '#00e3ae');
}

function drawPixelCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y += 6) {
    for (let x = -r; x <= r; x += 6) {
      if (x * x + y * y <= r * r) ctx.fillRect(cx + x, cy + y, 6, 6);
    }
  }
}

function drawPixelSun(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x, y, 18, 18);
  ctx.fillStyle = '#ff9f1c';
  ctx.fillRect(x + 4, y + 4, 10, 10);
}

function drawGarden(): void {
  const ctx = gardenCtx;
  const canvas = els.gardenCanvas;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#172b38');
  sky.addColorStop(0.52, '#24452e');
  sky.addColorStop(1, '#5f3b25');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawClouds(ctx);
  drawFence(ctx);

  const gap = 14;
  const startX = 38;
  const startY = 118;
  const tileW = Math.floor((canvas.width - startX * 2 - gap * (COLS - 1)) / COLS);
  const tileH = Math.floor((canvas.height - startY - 38 - gap * (ROWS - 1)) / ROWS);

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const index = row * COLS + col;
      const x = startX + col * (tileW + gap);
      const y = startY + row * (tileH + gap);
      drawPlot(ctx, x, y, tileW, tileH, data.plots[index], index);
    }
  }
}

function drawClouds(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = 'rgba(245, 255, 233, .16)';
  for (const [x, y] of [[72, 54], [520, 44], [610, 82]]) {
    ctx.fillRect(x, y, 42, 14);
    ctx.fillRect(x + 14, y - 12, 42, 14);
    ctx.fillRect(x + 48, y + 4, 36, 14);
  }
}

function drawFence(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#6f4a2d';
  for (let x = 0; x < els.gardenCanvas.width; x += 34) {
    ctx.fillRect(x, 92, 18, 44);
    ctx.fillStyle = '#8b6139';
    ctx.fillRect(x + 4, 94, 10, 12);
    ctx.fillStyle = '#6f4a2d';
  }
  ctx.fillRect(0, 106, els.gardenCanvas.width, 12);
  ctx.fillRect(0, 126, els.gardenCanvas.width, 10);
}

function drawPlot(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, plot: Plot, index: number): void {
  ctx.fillStyle = '#51341f';
  ctx.fillRect(x, y + 8, w, h - 8);
  ctx.fillStyle = '#7c4f2f';
  ctx.fillRect(x + 5, y, w - 10, h - 10);
  ctx.fillStyle = '#9b6a42';
  for (let i = 0; i < 5; i++) ctx.fillRect(x + 12 + i * 18, y + h - 20 - (i % 2) * 8, 16, 4);
  ctx.fillStyle = 'rgba(255,255,255,.08)';
  ctx.fillRect(x + 5, y, w - 10, 5);

  if (plot.plant) {
    drawPlant(ctx, x + Math.floor(w / 2), y + h - 24, plot.plant, plot.stage);
  } else {
    ctx.fillStyle = data.seeds > 0 ? 'rgba(255, 209, 102, .48)' : 'rgba(255,255,255,.16)';
    ctx.fillRect(x + Math.floor(w / 2) - 5, y + Math.floor(h / 2) - 5, 10, 10);
  }

  ctx.fillStyle = 'rgba(0,0,0,.24)';
  ctx.font = '12px monospace';
  ctx.fillText(String(index + 1), x + 8, y + 18);
}

function drawPlant(ctx: CanvasRenderingContext2D, x: number, ground: number, type: PlantType, stage: number): void {
  const s = Math.max(0, Math.min(3, stage));
  const stemH = [10, 20, 32, 44][s];
  ctx.fillStyle = '#2f8d55';
  ctx.fillRect(x - 3, ground - stemH, 6, stemH);
  drawTinyLeaf(ctx, x - 18, ground - Math.floor(stemH * .55), '#76d672');
  if (s >= 2) drawTinyLeaf(ctx, x + 8, ground - Math.floor(stemH * .75), '#9be15d');

  if (s === 0) return;
  if (type === 'sprout') {
    drawTinyLeaf(ctx, x - 10, ground - stemH - 4, '#9be15d');
    drawTinyLeaf(ctx, x + 2, ground - stemH - 8, '#76d672');
  } else if (type === 'tulip') {
    ctx.fillStyle = '#ff6b8a';
    ctx.fillRect(x - 12, ground - stemH - 12, 24, 16);
    ctx.fillStyle = '#ffd1dc';
    ctx.fillRect(x - 4, ground - stemH - 18, 8, 10);
  } else if (type === 'sunflower') {
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x - 18, ground - stemH - 18, 36, 36);
    ctx.fillStyle = '#7c4f2f';
    ctx.fillRect(x - 8, ground - stemH - 8, 16, 16);
  } else if (type === 'mushroom') {
    ctx.fillStyle = '#f2e8cf';
    ctx.fillRect(x - 7, ground - stemH, 14, stemH + 4);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(x - 20, ground - stemH - 16, 40, 18);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(x - 12, ground - stemH - 12, 6, 6);
    ctx.fillRect(x + 8, ground - stemH - 10, 6, 6);
  } else {
    ctx.fillStyle = '#7c4f2f';
    ctx.fillRect(x - 7, ground - stemH, 14, stemH);
    ctx.fillStyle = '#2f8d55';
    ctx.fillRect(x - 28, ground - stemH - 28, 56, 36);
    ctx.fillStyle = '#76d672';
    ctx.fillRect(x - 14, ground - stemH - 42, 36, 22);
  }
}

function drawTinyLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y + 4, 16, 8);
  ctx.fillRect(x + 4, y, 8, 16);
}

function renderUi(): void {
  els.sessionsCount.textContent = String(data.sessions);
  els.seedCount.textContent = String(data.seeds);
  els.gardenLevel.textContent = String(level());
  els.timeLabel.textContent = formatTime(Math.ceil(remaining));
  els.modeLabel.textContent = modeName(data.mode);
  els.startPauseBtn.textContent = running ? 'Pause' : 'Start';
  document.querySelectorAll<HTMLButtonElement>('.mode').forEach((button) => {
    button.classList.toggle('active', button.dataset.mode === data.mode);
  });
  updateSoundToggle();
  els.logList.innerHTML = data.log.map((item) => `<li>${item}</li>`).join('');
}

function renderAll(): void {
  renderUi();
  drawTimer();
  drawGarden();
}

function tick(now: number): void {
  const delta = (now - lastTick) / 1000;
  lastTick = now;
  if (running) {
    remaining -= delta;
    if (remaining <= 0) completeCurrentSession();
  }
  renderUi();
  drawTimer();
  requestAnimationFrame(tick);
}

els.startPauseBtn.addEventListener('click', () => {
  sound.play('click');
  running = !running;
  renderAll();
});
els.resetBtn.addEventListener('click', () => {
  sound.play('click');
  running = false;
  remaining = data.durations[data.mode];
  renderAll();
});
els.completeBtn.addEventListener('click', completeCurrentSession);
els.soundToggleBtn.addEventListener('click', () => {
  sound.toggle();
  updateSoundToggle();
});
els.clearGardenBtn.addEventListener('click', () => {
  sound.play('click');
  clearGarden();
});

document.querySelectorAll<HTMLButtonElement>('.mode').forEach((button) => {
  button.addEventListener('click', () => {
    sound.play('click');
    setMode(button.dataset.mode as Mode);
  });
});

[els.focusInput, els.shortInput, els.longInput].forEach((input) => input.addEventListener('change', () => {
  sound.play('click');
  syncDurationsFromInputs();
}));

els.gardenCanvas.addEventListener('click', (event) => {
  const rect = els.gardenCanvas.getBoundingClientRect();
  const scaleX = els.gardenCanvas.width / rect.width;
  const scaleY = els.gardenCanvas.height / rect.height;
  const px = (event.clientX - rect.left) * scaleX;
  const py = (event.clientY - rect.top) * scaleY;
  const gap = 14;
  const startX = 38;
  const startY = 118;
  const tileW = Math.floor((els.gardenCanvas.width - startX * 2 - gap * (COLS - 1)) / COLS);
  const tileH = Math.floor((els.gardenCanvas.height - startY - 38 - gap * (ROWS - 1)) / ROWS);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = startX + col * (tileW + gap);
      const y = startY + row * (tileH + gap);
      if (px >= x && px <= x + tileW && py >= y && py <= y + tileH) {
        if (plantAt(row * COLS + col)) sound.play('plant');
        return;
      }
    }
  }
});

syncInputs();
renderAll();
requestAnimationFrame(tick);
