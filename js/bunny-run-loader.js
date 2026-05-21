import { buildRunFrames } from "./art/bunny-frames.js";
import { loadBunnyFrames } from "./bunny-mesh-source.js";

const SPEED_KEY = "bunny-preview-speed";
const GAME_CACHE_KEY = "bunny-game-run-cache-v3";
const DEFAULT_FRAME_MS = 280;

export function loadPreviewSpeed() {
  try {
    const saved = Number(localStorage.getItem(SPEED_KEY));
    if (saved >= 80 && saved <= 800) return saved;
  } catch {
    /* ignore */
  }
  return DEFAULT_FRAME_MS;
}

function loadGameCache() {
  try {
    const raw = sessionStorage.getItem(GAME_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (!Array.isArray(cached.frames) || cached.frames.length < 2) return null;
    return {
      frames: buildRunFrames(cached.frames),
      frameMs: cached.frameMs ?? loadPreviewSpeed(),
    };
  } catch {
    return null;
  }
}

/** Same run cycle as bunny-draw.html → buildRunFrames (editor order). */
export function loadBunnyRunCycle() {
  const { frames: loaded, source, frameMs } = loadBunnyFrames();
  let frames = buildRunFrames(loaded);
  let resolvedSource = source;
  let ms = frameMs ?? loadPreviewSpeed();

  if (frames.length < 2) {
    const cached = loadGameCache();
    if (cached) {
      frames = cached.frames;
      resolvedSource = "game-cache";
      ms = cached.frameMs;
    }
  }

  if (frames.length >= 2) {
    cacheBunnyRunForGame(frames, ms);
  }

  return {
    frames: frames.length ? frames : loaded,
    frameMs: ms,
    source: resolvedSource,
  };
}

export function cacheBunnyRunForGame(frames, frameMs = loadPreviewSpeed()) {
  try {
    sessionStorage.setItem(
      GAME_CACHE_KEY,
      JSON.stringify({ frames, frameMs }),
    );
  } catch {
    /* ignore */
  }
}

/** Build js/art/bunny-run-frames.js content from the current draw cycle. */
export function formatRunFramesModule(frames, frameMs = loadPreviewSpeed(), build = "") {
  const blocks = frames
    .map(
      (rows, i) =>
        `/** Cycle ${i + 1} — ${rows[0]?.length ?? 0} × ${rows.length} */\nexport const BUNNY_RUN_FRAME_${i + 1} = [\n${rows.map((r) => `  "${r}",`).join("\n")}\n];`,
    )
    .join("\n\n");

  const names = frames.map((_, i) => `BUNNY_RUN_FRAME_${i + 1}`).join(", ");

  return `/** Auto-generated — paste into js/art/bunny-run-frames.js or run extract script */\nexport const BUNNY_RUN_BUILD = ${JSON.stringify(build || "draw-export")};\nexport const BUNNY_RUN_FRAME_MS = ${frameMs};\n\n${blocks}\n\nexport const BUNNY_RUN_FRAMES = [${names}];\n`;
}

export function downloadRunFramesModule(frames, frameMs, build) {
  const text = formatRunFramesModule(frames, frameMs, build);
  const blob = new Blob([text], { type: "text/javascript" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bunny-run-frames.js";
  a.click();
  URL.revokeObjectURL(url);
}
