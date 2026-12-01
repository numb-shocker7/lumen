// UI and render loop: a worker pool renders one sample pass at a time, tiles
// are accumulated into a float film, and the film is tone mapped to the canvas
// after every completed pass.

import { SCENES } from './scene.js';
import { createAccumulator, addSample, resolve } from './render.js';

const TILE = 48;

const state = {
  sceneName: 'cornell',
  width: 480,
  height: 360,
  maxSamples: 0,
  maxDepth: 10,
  running: false,
  passes: 0,
  acc: null,
  imageData: null,
  tiles: [],
  pending: 0,
  workers: [],
  seed: Math.floor(Math.random() * 1e6),
  startTime: 0,
  lastDraw: 0,
};

const $ = (sel) => document.querySelector(sel);
const canvas = $('#film');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

function exposure() {
  return SCENES[state.sceneName]().exposure ?? 1;
}

function makeTiles() {
  const tiles = [];
  for (let y = 0; y < state.height; y += TILE) {
    for (let x = 0; x < state.width; x += TILE) {
      tiles.push({ x0: x, y0: y, x1: Math.min(x + TILE, state.width), y1: Math.min(y + TILE, state.height) });
    }
  }
  return tiles;
}

function spawnWorkers() {
  state.workers.forEach((w) => w.terminate());
  const count = Math.max(1, Math.min(4, navigator.hardwareConcurrency || 4));
  state.workers = [];
  for (let i = 0; i < count; i++) {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (event) => onTile(event.data);
    worker.onerror = (event) => {
      console.error('render worker failed', event.message);
      const el = document.getElementById('stats');
      if (el) el.textContent = 'worker error: ' + event.message;
    };
    state.workers.push(worker);
  }
}

function dispatchSample() {
  state.tiles = makeTiles();
  state.pending = state.tiles.length;
  state.tiles.forEach((tile, i) => {
    const worker = state.workers[i % state.workers.length];
    worker.postMessage({
      sceneName: state.sceneName,
      width: state.width,
      height: state.height,
      tile,
      sample: state.passes,
      seed: state.seed,
      maxDepth: state.maxDepth,
    });
  });
}

function onTile({ tile, buffer }) {
  const w = tile.x1 - tile.x0;
  for (let y = tile.y0; y < tile.y1; y++) {
    for (let x = tile.x0; x < tile.x1; x++) {
      const i = ((y - tile.y0) * w + (x - tile.x0)) * 3;
      addSample(state.acc, x, y, { x: buffer[i], y: buffer[i + 1], z: buffer[i + 2] });
    }
  }
  state.pending -= 1;
  if (state.pending > 0) return;

  state.passes += 1;
  state.acc.passes = state.passes;
  draw();
  updateStats();

  if (state.maxSamples > 0 && state.passes >= state.maxSamples) {
    stop();
    return;
  }
  if (state.running) dispatchSample();
}

function draw() {
  resolve(state.acc, exposure(), state.imageData.data);
  ctx.putImageData(state.imageData, 0, 0);
  state.lastDraw = performance.now();
}

function updateStats() {
  const seconds = Math.max(0.001, (performance.now() - state.startTime) / 1000);
  const perSample = (state.width * state.height) / 1000;
  $('#stats').textContent = `${state.passes} samples · ${((state.passes * perSample) / seconds).toFixed(1)}k rays/s · ${seconds.toFixed(1)}s · ${state.width}x${state.height}`;
  $('#progress').style.width = state.maxSamples > 0 ? `${Math.min(100, (state.passes / state.maxSamples) * 100)}%` : `${Math.min(100, state.passes / 4)}%`;
}

function reset() {
  stop();
  canvas.width = state.width;
  canvas.height = state.height;
  state.acc = createAccumulator(state.width, state.height);
  state.imageData = ctx.createImageData(state.width, state.height);
  state.passes = 0;
  state.seed = Math.floor(Math.random() * 1e6);
  ctx.fillStyle = '#0b0d10';
  ctx.fillRect(0, 0, state.width, state.height);
  $('#stats').textContent = 'ready';
  $('#progress').style.width = '0%';
}

function start() {
  if (state.running) return;
  state.running = true;
  state.startTime = performance.now();
  $('#toggle').textContent = 'Pause';
  dispatchSample();
}

function stop() {
  state.running = false;
  $('#toggle').textContent = 'Resume';
}

function restart() {
  const wasRunning = state.running;
  reset();
  if (wasRunning) start();
}

function init() {
  const sceneSel = $('#scene');
  Object.keys(SCENES).forEach((name) => {
    const o = document.createElement('option');
    o.value = name;
    o.textContent = name;
    sceneSel.appendChild(o);
  });
  sceneSel.value = state.sceneName;

  $('#toggle').addEventListener('click', () => (state.running ? stop() : start()));
  $('#restart').addEventListener('click', restart);
  sceneSel.addEventListener('change', () => {
    state.sceneName = sceneSel.value;
    restart();
    start();
  });
  $('#resolution').addEventListener('change', (e) => {
    const [w, h] = e.target.value.split('x').map(Number);
    state.width = w;
    state.height = h;
    restart();
    start();
  });
  $('#quality').addEventListener('change', (e) => {
    state.maxSamples = Number(e.target.value);
    if (state.maxSamples > 0 && state.passes >= state.maxSamples) restart();
    if (!state.running) start();
  });
  $('#save').addEventListener('click', () => {
    canvas.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `lumen-${state.sceneName}-${state.passes}spp.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  });

  spawnWorkers();
  reset();
  start();
}

document.addEventListener('DOMContentLoaded', init);
