import { buildRunFrames } from "./art/bunny-frames.js";
import { initBunnyExport } from "./bunny-export.js";
import { loadBunnyFrames } from "./bunny-mesh-source.js";
import { renderMesh } from "./pixel-renderer.js";

const SPEED_KEY = "bunny-preview-speed";
const DEFAULT_FRAME_MS = 280;

const canvas = document.querySelector("[data-pixel-art='bunny']");
const stamp = document.getElementById("bunny-build");
const speedSlider = document.getElementById("speed-slider");
const speedValue = document.getElementById("speed-value");

let frameMs = DEFAULT_FRAME_MS;
let frameIndex = 0;
let lastTick = 0;
let frames = [];

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function loadSpeed() {
  try {
    const saved = Number(localStorage.getItem(SPEED_KEY));
    if (saved >= 80 && saved <= 800) return saved;
  } catch {
    /* ignore */
  }
  return DEFAULT_FRAME_MS;
}

function saveSpeed(ms) {
  try {
    localStorage.setItem(SPEED_KEY, String(ms));
  } catch {
    /* ignore */
  }
}

function updateSpeedUI() {
  if (speedSlider) {
    speedSlider.value = String(frameMs);
    speedSlider.setAttribute("aria-valuetext", `${frameMs} milliseconds per frame`);
  }
  if (speedValue) speedValue.textContent = `${frameMs} ms`;
}

function drawFrame(index) {
  if (!canvas || !frames.length) return;
  renderMesh(canvas, frames[index]);
}

function startAnimation() {
  if (!canvas || frames.length < 2 || prefersReducedMotion()) {
    drawFrame(0);
    return;
  }

  lastTick = performance.now();

  const tick = (now) => {
    if (now - lastTick >= frameMs) {
      frameIndex = (frameIndex + 1) % frames.length;
      drawFrame(frameIndex);
      lastTick = now;
    }
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

function init() {
  frameMs = loadSpeed();
  updateSpeedUI();

  speedSlider?.addEventListener("input", () => {
    frameMs = Number(speedSlider.value);
    updateSpeedUI();
    saveSpeed(frameMs);
  });

  const { frames: loaded, source } = loadBunnyFrames();
  frames = buildRunFrames(loaded);

  if (stamp) {
    stamp.hidden = false;
    const w = frames[0]?.[0]?.length ?? 0;
    const h = frames[0]?.length ?? 0;
    stamp.textContent =
      frames.length >= 2
        ? `${w}×${h} · ${frames.length} frames · ${source}`
        : `${w}×${h} · draw 2+ frames · ${source}`;
  }

  drawFrame(0);
  startAnimation();

  initBunnyExport({
    getFrames: () => frames,
    getFrameMs: () => frameMs,
    getScale: () => Number(document.getElementById("export-scale")?.value ?? 16),
  });
}

init();
