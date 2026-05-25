import {
  CARROT_MESH,
  GAME_PALETTE,
  pickWeatherObstacle,
} from "./art/bunny-game-obstacles.js";
import {
  createBlinkState,
  meshWithBlink,
  onRunCycleComplete,
} from "./bunny-blink.js";
import { loadBunnyRunCycle } from "./bunny-run-loader.js";
import {
  blendWeather,
  createWeatherState,
  drawWeatherBackdrop,
  drawWeatherFlash,
  drawWeatherParticles,
  tickWeather,
  randomWeatherStartIndex,
  weatherLabel,
  weatherPhase,
} from "./bunny-game-weather.js";

const INK = "#171717";
const PAPER = "#ffffff";

const CELL = 5;
const GRAVITY = 0.5;
/** Carrot boost — slightly lighter falls, normal jumps */
const GRAVITY_FLOAT = 0.35;
const JUMP_VELOCITY = -10.5;
const FLOAT_DURATION_MS = 5000;
const BASE_SPEED = 3.8;
const SPEED_RAMP = 0.0002;
let frameMs = 200;
const JUMP_FRAME_INDEX = 2;
const MIN_SPAWN_GAP = 300;
const MAX_SPAWN_GAP = 520;
const BUNNY_HIT_INSET = CELL * 0.85;
const OBSTACLE_HIT_INSET = CELL * 1.1;

/** Resolved on each `initBunnyGame()` — not at module load (embed mounts later). */
let canvas = null;
let stage = null;
let overlay = null;
let messageEl = null;
let scoreEl = null;
let hintEl = null;
let ctx = null;

function bindDom() {
  stage = document.getElementById("game-stage");
  canvas = document.getElementById("game-canvas");
  overlay = document.getElementById("game-overlay");
  messageEl = document.getElementById("game-message");
  scoreEl = document.getElementById("score-value");
  hintEl = document.getElementById("game-hint");
  ctx = canvas?.getContext("2d") ?? null;
  return Boolean(stage && canvas && ctx);
}

let frames = [];
let width = 0;
let height = 0;
let groundY = 0;
let bunnyW = 0;
let bunnyH = 0;

let state = "idle";
let score = 0;
let speed = BASE_SPEED;
let distance = 0;
let frameIndex = 0;
let lastFrameTick = 0;
let nextSpawnAt = 0;
let floatUntil = 0;

let bunnyX = 0;
let bunnyY = 0;
let velocityY = 0;
let isAirborne = false;

/** @type {{ type: string, mesh: string[][], w: number, h: number, x: number, hasCarrot?: boolean, carrotCollected?: boolean, carrotW?: number, carrotH?: number, carrotOffsetX?: number, carrotOffsetY?: number }[]} */
let obstacles = [];

const weatherState = createWeatherState();
const blinkState = createBlinkState();
let currentWeather = blendWeather(weatherPhase(0, weatherState.startIndex));

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function meshSize(rows) {
  return { w: rows[0].length * CELL, h: rows.length * CELL };
}

function isFloating() {
  return performance.now() < floatUntil;
}

function currentGravity() {
  return isFloating() ? GRAVITY_FLOAT : GRAVITY;
}

function drawMesh(rows, x, y, palette = GAME_PALETTE) {
  for (let row = 0; row < rows.length; row++) {
    for (let col = 0; col < rows[row].length; col++) {
      const cell = rows[row][col];
      if (cell === "0") continue;
      ctx.fillStyle = palette[cell] ?? INK;
      ctx.fillRect(x + col * CELL, y + row * CELL, CELL, CELL);
    }
  }
}

function formatScore(n) {
  return String(Math.floor(n)).padStart(5, "0");
}

function setOverlay(text, visible) {
  if (!overlay || !messageEl) return;
  messageEl.textContent = text;
  overlay.hidden = !visible;
}

function updateHint(text) {
  if (hintEl) hintEl.textContent = text;
}

function resetRun() {
  score = 0;
  distance = 0;
  speed = BASE_SPEED;
  frameIndex = 0;
  lastFrameTick = performance.now();
  nextSpawnAt = 140;
  obstacles = [];
  velocityY = 0;
  isAirborne = false;
  floatUntil = 0;
  weatherState.flash = 0;
  weatherState.flashUntil = 0;
  blinkState.runCycles = 0;
  blinkState.until = 0;
  weatherState.startIndex = randomWeatherStartIndex();
  currentWeather = blendWeather(weatherPhase(0, weatherState.startIndex));
  bunnyY = groundY - bunnyH;
  if (scoreEl) scoreEl.textContent = formatScore(0);
}

function startPlaying() {
  state = "playing";
  resetRun();
  setOverlay("", false);
  updateHint("Space or ↑ to jump · grab carrots for float");
}

function gameOver() {
  state = "over";
  setOverlay(`Game over · ${formatScore(score)} · press Space to retry`, true);
  updateHint("Space or ↑ to play again");
}

function jumpFrameIndex() {
  return frames.length > JUMP_FRAME_INDEX ? JUMP_FRAME_INDEX : 0;
}

function jump() {
  if (!isAirborne) {
    velocityY = JUMP_VELOCITY;
    isAirborne = true;
    frameIndex = jumpFrameIndex();
  }
}

function onAction() {
  if (state === "idle") {
    startPlaying();
    jump();
    return;
  }
  if (state === "over") {
    startPlaying();
    return;
  }
  if (state === "playing") jump();
}

function spawnGroundCarrot(x, palette = GAME_PALETTE) {
  const { w, h } = meshSize(CARROT_MESH);
  obstacles.push({
    type: "carrot",
    mesh: CARROT_MESH,
    palette,
    w,
    h,
    x,
    carrotCollected: false,
  });
}

function spawnObstacle() {
  const weatherId = weatherLabel(weatherPhase(distance, weatherState.startIndex));
  const pick = pickWeatherObstacle(weatherId);
  const { w, h } = meshSize(pick.mesh);
  const x = width + w;

  obstacles.push({
    type: pick.type,
    mesh: pick.mesh,
    palette: pick.palette,
    w,
    h,
    x,
  });

  if (Math.random() < pick.carrotChance) {
    const carrot = meshSize(CARROT_MESH);
    const gap = CELL * 3;
    spawnGroundCarrot(x - carrot.w - gap, pick.palette);
  }
}

function obstacleBottomY(obs) {
  return groundY - obs.h;
}

function carrotRect(obs) {
  return {
    x: obs.x,
    y: groundY - obs.h,
    w: obs.w,
    h: obs.h,
  };
}

function bodyRect(obs) {
  return {
    x: obs.x,
    y: obstacleBottomY(obs),
    w: obs.w,
    h: obs.h,
  };
}

function bunnyRect() {
  return {
    x: bunnyX + BUNNY_HIT_INSET,
    y: bunnyY + BUNNY_HIT_INSET,
    w: bunnyW - BUNNY_HIT_INSET * 2,
    h: bunnyH - BUNNY_HIT_INSET * 2,
  };
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function collectCarrot(obs) {
  obs.carrotCollected = true;
  floatUntil = performance.now() + FLOAT_DURATION_MS;
}

function hitTest() {
  const bunny = bunnyRect();

  for (const obs of obstacles) {
    if (obs.type === "carrot") {
      if (!obs.carrotCollected) {
        const carrot = carrotRect(obs);
        const pad = CELL * 0.35;
        const pickup = {
          x: carrot.x - pad,
          y: carrot.y - pad,
          w: carrot.w + pad * 2,
          h: carrot.h + pad * 2,
        };
        if (rectsOverlap(bunny, pickup)) collectCarrot(obs);
      }
      continue;
    }

    const body = bodyRect(obs);
    const hitbox = {
      x: body.x + OBSTACLE_HIT_INSET,
      y: body.y + OBSTACLE_HIT_INSET,
      w: body.w - OBSTACLE_HIT_INSET * 2,
      h: body.h - OBSTACLE_HIT_INSET * 2,
    };
    if (hitbox.w <= 0 || hitbox.h <= 0) continue;
    if (rectsOverlap(bunny, hitbox)) return true;
  }
  return false;
}

function tickAnimation(now) {
  if (frames.length < 2 || isAirborne || prefersReducedMotion()) return;
  if (now - lastFrameTick >= frameMs) {
    const next = (frameIndex + 1) % frames.length;
    if (next === 0) onRunCycleComplete(blinkState, now);
    frameIndex = next;
    lastFrameTick = now;
  }
}

function currentBunnyFrame(now = performance.now()) {
  let frame;
  if (isAirborne) frame = frames[jumpFrameIndex()] ?? frames[0];
  else frame = frames[frameIndex] ?? frames[0];
  return meshWithBlink(frame, blinkState, now);
}

function drawObstacle(obs) {
  const palette = obs.palette ?? GAME_PALETTE;
  if (obs.type === "carrot") {
    if (!obs.carrotCollected) {
      drawMesh(obs.mesh, obs.x, groundY - obs.h, palette);
    }
    return;
  }

  drawMesh(obs.mesh, obs.x, obstacleBottomY(obs), palette);
}

function drawFloatIndicator() {
  if (!isFloating()) return;
  const remaining = Math.ceil((floatUntil - performance.now()) / 1000);
  ctx.fillStyle = currentWeather.ink;
  ctx.font = "600 10px ui-monospace, monospace";
  ctx.fillText(`float ${remaining}s`, bunnyX, bunnyY - 6);
}

function weatherHintName(id) {
  return { sunny: "sunny", rain: "rain", snow: "snow", thunder: "storm" }[id] ?? id;
}

function updateWeatherHud() {
  if (state !== "playing" || !hintEl) return;
  const name = weatherHintName(
    weatherLabel(weatherPhase(distance, weatherState.startIndex)),
  );
  hintEl.textContent = `Space or ↑ to jump · carrots = 5s float · ${name}`;
}

function updatePlaying() {
  velocityY += currentGravity();
  bunnyY += velocityY;

  const floor = groundY - bunnyH;
  if (bunnyY >= floor) {
    bunnyY = floor;
    velocityY = 0;
    isAirborne = false;
  }

  distance += speed;
  speed = BASE_SPEED + distance * SPEED_RAMP;
  score = Math.floor(distance / 8);
  if (scoreEl) scoreEl.textContent = formatScore(score);

  for (const obs of obstacles) {
    obs.x -= speed;
  }
  obstacles = obstacles.filter((o) => o.x + o.w > -CELL);

  if (distance >= nextSpawnAt) {
    spawnObstacle();
    nextSpawnAt =
      distance + MIN_SPAWN_GAP + Math.random() * (MAX_SPAWN_GAP - MIN_SPAWN_GAP);
  }

  if (hitTest()) gameOver();
  updateWeatherHud();
}

function draw() {
  const reduced = prefersReducedMotion();
  const phase = weatherPhase(
    state === "playing" ? distance : 0,
    weatherState.startIndex,
  );
  currentWeather = blendWeather(phase);

  drawWeatherBackdrop(ctx, {
    width,
    height,
    groundY,
    distance,
    weather: currentWeather,
    cell: CELL,
    reducedMotion: reduced,
  });

  drawWeatherParticles(ctx, weatherState, currentWeather, CELL);

  for (const obs of obstacles) {
    drawObstacle(obs);
  }

  const frame = currentBunnyFrame();
  const eye = currentWeather.id === "thunder" ? "#f5f5f5" : PAPER;
  if (!hideCanvasBunny && frame) {
    drawMesh(frame, bunnyX, bunnyY, {
      1: currentWeather.ink,
      2: eye,
    });
  }

  drawWeatherFlash(ctx, weatherState, width, height);
  drawFloatIndicator();

  if (state === "playing") {
    tickWeather(
      weatherState,
      currentWeather,
      width,
      height,
      CELL,
      true,
      reduced,
    );
  }
}

function resize() {
  if (!stage || !canvas) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = stage.getBoundingClientRect();
  width = rect.width;
  height = rect.height;

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  groundY = height - CELL * 3;
  bunnyX = Math.round(width * 0.12);

  const frame = frames[0];
  if (frame) {
    bunnyW = frame[0].length * CELL;
    bunnyH = frame.length * CELL;
  }

  bunnyY = groundY - bunnyH;
}

let hideCanvasBunny = false;
let loopActive = false;
let rafId = 0;
/** @type {((e: KeyboardEvent) => void) | null} */
let keydownHandler = null;
/** @type {((e: PointerEvent) => void) | null} */
let pointerdownHandler = null;
let initialized = false;

function loop(now) {
  if (!loopActive) return;

  tickAnimation(now);

  if (state === "playing") updatePlaying();

  draw();
  rafId = requestAnimationFrame(loop);
}

/** Canvas runner visible and game begins (after DOM → canvas handoff). */
export function revealBunnyAndStartGame() {
  hideCanvasBunny = false;
  onAction();
}

/**
 * @param {{ autoStart?: boolean; showOverlay?: boolean; hideCanvasBunny?: boolean }} [options]
 */
/** @returns {boolean} false when `#game-stage` / `#game-canvas` are not in the document yet */
export function initBunnyGame(options = {}) {
  if (initialized) return true;
  if (!bindDom()) return false;
  initialized = true;
  loopActive = true;
  hideCanvasBunny = options.hideCanvasBunny === true;

  const cycle = loadBunnyRunCycle();
  frames = cycle.frames;
  frameMs = cycle.frameMs;

  resize();
  window.addEventListener("resize", resize);

  const reduced = prefersReducedMotion();
  state = "idle";
  resetRun();

  const frameNote =
    frames.length >= 2
      ? `${frames.length} frames · ${frameMs} ms`
      : "draw 2+ frames in editor";

  const showOverlay = options.showOverlay !== false;
  if (showOverlay) {
    setOverlay("PRESS SPACE TO START", true);
  } else {
    setOverlay("", false);
  }

  updateHint(
    reduced
      ? "Reduced motion · Space to start"
      : `Space or ↑ to jump · carrots = 5s float · weather shifts as you run · ${frameNote}`,
  );

  keydownHandler = (e) => {
    if (e.code === "Space" || e.code === "ArrowUp") {
      e.preventDefault();
      onAction();
    }
  };
  window.addEventListener("keydown", keydownHandler);

  pointerdownHandler = (e) => {
    e.preventDefault();
    onAction();
  };
  stage.addEventListener("pointerdown", pointerdownHandler);

  rafId = requestAnimationFrame(loop);

  if (options.autoStart && !hideCanvasBunny) {
    onAction();
  }

  return true;
}

export function destroyBunnyGame() {
  if (!initialized) return;
  initialized = false;
  hideCanvasBunny = false;
  loopActive = false;
  cancelAnimationFrame(rafId);
  window.removeEventListener("resize", resize);
  if (keydownHandler) {
    window.removeEventListener("keydown", keydownHandler);
    keydownHandler = null;
  }
  if (pointerdownHandler && stage) {
    stage.removeEventListener("pointerdown", pointerdownHandler);
    pointerdownHandler = null;
  }
  state = "idle";
  setOverlay("", true);
  stage = null;
  canvas = null;
  overlay = null;
  messageEl = null;
  scoreEl = null;
  hintEl = null;
  ctx = null;
}

if (document.getElementById("game-stage") && document.getElementById("game-canvas")) {
  initBunnyGame();
}
