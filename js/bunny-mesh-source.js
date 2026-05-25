import { BUNNY_MESH as FILE_MESH, BUNNY_BUILD } from "./art/bunny.js";
import {
  BUNNY_RUN_BUILD as FILE_RUN_BUILD,
  BUNNY_RUN_FRAMES as FILE_RUN_FRAMES,
  BUNNY_RUN_FRAME_MS as FILE_RUN_MS,
} from "./art/bunny-run-frames.js";

const FRAMES_KEY = "bunny-draw-frames";
const LEGACY_A = "bunny-draw-frame-a";
const LEGACY_B = "bunny-draw-frame-b";
const PAIR_KEY = "bunny-mesh-pair";

function trimMesh(rows) {
  if (!rows.length) return rows;

  let top = 0;
  let bottom = rows.length - 1;
  let left = rows[0].length;
  let right = 0;

  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      if (rows[y][x] !== "0") {
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
    }
  }

  if (left > right) return [];

  return rows.slice(top, bottom + 1).map((row) => row.slice(left, right + 1));
}

function gridToRows(grid) {
  return grid.map((row) => row.map((v) => String(v)).join(""));
}

function emptyGrid(size) {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

export function saveFrameSequence(
  grids,
  size,
  { ghostIndex = 0, showGhost = true, ghostSource = "frame" } = {},
) {
  localStorage.setItem(
    FRAMES_KEY,
    JSON.stringify({ size, grids, ghostIndex, showGhost, ghostSource })
  );
}

export function loadFrameSequence(size) {
  try {
    const raw = localStorage.getItem(FRAMES_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      const { size: savedSize, grids, ghostIndex, showGhost, ghostSource } = data;
      if (savedSize === size && Array.isArray(grids) && grids.length) {
        return {
          grids,
          ghostIndex: typeof ghostIndex === "number" ? ghostIndex : 0,
          showGhost: showGhost !== false,
          ghostSource: ghostSource === "rest" ? "rest" : "frame",
        };
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

function loadLegacyGrids(size) {
  const grids = [emptyGrid(size), emptyGrid(size)];
  const keys = [LEGACY_A, LEGACY_B];
  let any = false;

  for (let i = 0; i < keys.length; i++) {
    try {
      const raw = localStorage.getItem(keys[i]);
      if (!raw) continue;
      const data = JSON.parse(raw);
      if (!Array.isArray(data) || data.length !== size) continue;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const v = data[y][x];
          grids[i][y][x] = v === 1 || v === 2 ? v : 0;
        }
      }
      any = true;
    } catch {
      /* ignore */
    }
  }

  return any ? grids : null;
}

function preferDrawFrames() {
  try {
    if (new URLSearchParams(location.search).get("draw") === "1") return true;
    return localStorage.getItem("bunny-prefer-draw") === "1";
  } catch {
    return false;
  }
}

/** @returns {{ frames: string[][], source: string }} */
export function loadBunnyFrames() {
  const size = 20;

  const sequence = loadFrameSequence(size);
  if (sequence) {
    const frames = sequence.grids
      .map((grid) => trimMesh(gridToRows(grid)))
      .filter((rows) => rows.length);
    if (frames.length) {
      return {
        frames,
        source: "draw-sequence",
        build: FILE_RUN_BUILD,
        frameMs: FILE_RUN_MS,
      };
    }
  }

  if (FILE_RUN_FRAMES.length >= 2 && !preferDrawFrames()) {
    return {
      frames: FILE_RUN_FRAMES,
      source: "file-run",
      build: FILE_RUN_BUILD,
      frameMs: FILE_RUN_MS,
    };
  }

  try {
    const raw = localStorage.getItem(PAIR_KEY);
    if (raw) {
      const { frameA, frameB } = JSON.parse(raw);
      if (frameA?.length && frameB?.length) {
        return { frames: [frameA, frameB], source: "pair" };
      }
    }
  } catch {
    /* ignore */
  }

  const legacy = loadLegacyGrids(size);
  if (legacy) {
    const frames = legacy.map((g) => trimMesh(gridToRows(g))).filter((r) => r.length);
    if (frames.length) return { frames, source: "draw-legacy" };
  }

  if (FILE_RUN_FRAMES.length >= 2) {
    return {
      frames: FILE_RUN_FRAMES,
      source: "file-run",
      build: FILE_RUN_BUILD,
      frameMs: FILE_RUN_MS,
    };
  }

  return { frames: [FILE_MESH], source: "file-fallback", build: BUNNY_BUILD };
}
