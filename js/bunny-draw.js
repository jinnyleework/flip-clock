import { buildRunFrames } from "./art/bunny-frames.js";
import {
  cacheBunnyRunForGame,
  downloadRunFramesModule,
  loadPreviewSpeed,
} from "./bunny-run-loader.js";
import { saveFrameSequence } from "./bunny-mesh-source.js";
import { BUNNY_BUILD, BUNNY_REST_MESH } from "./art/bunny.js";

const SIZE = 20;
const MAX_FRAMES = 12;
const MIN_FRAMES = 2;

let tool = "paint";
let isDrawing = false;
let paintValue = 1;
let activeIndex = 0;
let ghostIndex = 0;
let ghostSource = "frame";
let showGhost = true;

const board = document.getElementById("draw-board");
const exportOut = document.getElementById("export-out");
const frameLabel = document.getElementById("frame-label");
const frameTabs = document.getElementById("frame-tabs");
const frameOrderList = document.getElementById("frame-order-list");
const ghostToggle = document.getElementById("ghost-toggle");
const ghostSelect = document.getElementById("ghost-select");

/** @type {number[][][]} */
let frameGrids = [emptyGrid(), emptyGrid()];

function emptyGrid() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function currentGrid() {
  return frameGrids[activeIndex];
}

function meshToGrid(rows, { offsetX, offsetY } = {}) {
  const width = rows[0]?.length ?? 0;
  const grid = emptyGrid();
  const x0 = offsetX ?? Math.floor((SIZE - width) / 2);
  const y0 = offsetY ?? Math.max(0, SIZE - rows.length - 1);

  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const v = Number(rows[y][x]);
      if (!v) continue;
      const gx = x0 + x;
      const gy = y0 + y;
      if (gx < 0 || gy < 0 || gx >= SIZE || gy >= SIZE) continue;
      grid[gy][gx] = v;
    }
  }

  return grid;
}

const REST_GHOST_GRID = meshToGrid(BUNNY_REST_MESH);

function frameLabelAt(index) {
  return String(index + 1);
}

function cellIndex(x, y) {
  return y * SIZE + x;
}

function buildBoard() {
  const fragment = document.createDocumentFragment();

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "draw-cell";
      cell.dataset.x = String(x);
      cell.dataset.y = String(y);
      fragment.appendChild(cell);
    }
  }

  board.replaceChildren(fragment);
  syncBoard();
}

function syncBoard() {
  const grid = currentGrid();
  const useGhost =
    showGhost &&
    ((ghostSource === "rest") ||
      (ghostIndex !== activeIndex && ghostIndex >= 0 && ghostIndex < frameGrids.length));
  const ghost =
    !useGhost ? null : ghostSource === "rest" ? REST_GHOST_GRID : frameGrids[ghostIndex];
  const cells = board.children;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const cell = cells[cellIndex(x, y)];
      const v = grid[y][x];
      const g = ghost ? ghost[y][x] : 0;

      cell.classList.toggle("is-on", v === 1 || v === 2);
      cell.classList.toggle("is-eye", v === 2);
      cell.classList.toggle("has-ghost", useGhost && g !== 0);
      cell.classList.toggle("is-ghost-eye", useGhost && g === 2);
    }
  }
}

function setPixel(x, y, value) {
  const grid = currentGrid();
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
  grid[y][x] = value;
  syncBoard();
}

function valueForTool() {
  if (tool === "paint") return 1;
  if (tool === "eye") return 2;
  return 0;
}

function applyAt(target) {
  const x = Number(target.dataset.x);
  const y = Number(target.dataset.y);
  if (Number.isNaN(x) || Number.isNaN(y)) return;
  setPixel(x, y, paintValue);
}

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

function gridToMesh(grid, trim = true) {
  const rows = grid.map((row) => row.map((v) => String(v)).join(""));
  return trim ? trimMesh(rows) : rows;
}

function meshToCode(index, rows) {
  const n = index + 1;
  const name = `BUNNY_FRAME_${n}`;
  if (!rows.length) return `// Frame ${n}: empty`;
  const lines = rows.map((r) => `  "${r}",`);
  return `export const ${name} = [\n${lines.join("\n")}\n];`;
}

function saveAllFrames() {
  saveFrameSequence(frameGrids, SIZE, { ghostIndex, showGhost, ghostSource });
  const trimmed = frameGrids.map((g) => gridToMesh(g, true)).filter((r) => r.length);
  const cycle = buildRunFrames(trimmed);
  if (cycle.length >= 2) cacheBunnyRunForGame(cycle, loadPreviewSpeed());
}

function clampGhostIndex() {
  if (ghostIndex >= frameGrids.length) ghostIndex = 0;
  if (ghostIndex < 0) ghostIndex = 0;
}

function adjustIndexAfterRemove(removed) {
  if (activeIndex === removed) activeIndex = Math.min(removed, frameGrids.length - 1);
  else if (activeIndex > removed) activeIndex--;

  if (ghostIndex === removed) ghostIndex = 0;
  else if (ghostIndex > removed) ghostIndex--;
  clampGhostIndex();
}

function swapFrames(a, b) {
  [frameGrids[a], frameGrids[b]] = [frameGrids[b], frameGrids[a]];

  if (activeIndex === a) activeIndex = b;
  else if (activeIndex === b) activeIndex = a;

  if (ghostIndex === a) ghostIndex = b;
  else if (ghostIndex === b) ghostIndex = a;
}

function moveFrame(index, direction) {
  const target = index + direction;
  if (target < 0 || target >= frameGrids.length) return;
  swapFrames(index, target);
}

function renderGhostSelect() {
  if (!ghostSelect) return;

  ghostSelect.replaceChildren();

  const restOpt = document.createElement("option");
  restOpt.value = "rest";
  restOpt.textContent = "Sleeping bunny";
  ghostSelect.appendChild(restOpt);

  frameGrids.forEach((_, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = `Frame ${frameLabelAt(i)}`;
    ghostSelect.appendChild(opt);
  });

  ghostSelect.value = ghostSource === "rest" ? "rest" : String(ghostIndex);
  if (!ghostSelect.value && ghostSelect.options.length) {
    ghostSource = "rest";
    ghostSelect.value = "rest";
  }

  ghostSelect.disabled = !showGhost;
}

function renderTabs() {
  if (!frameTabs) return;

  frameTabs.replaceChildren();

  frameGrids.forEach((_, i) => {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "draw-frame-tab";
    tab.dataset.index = String(i);
    tab.setAttribute("role", "tab");
    tab.textContent = frameLabelAt(i);
    if (i === activeIndex) {
      tab.classList.add("is-active");
      tab.setAttribute("aria-selected", "true");
      tab.setAttribute("aria-pressed", "true");
    } else {
      tab.setAttribute("aria-selected", "false");
      tab.setAttribute("aria-pressed", "false");
    }
    tab.addEventListener("click", () => selectFrame(i));
    frameTabs.appendChild(tab);
  });
}

function renderOrderList() {
  if (!frameOrderList) return;

  frameOrderList.replaceChildren();

  frameGrids.forEach((_, i) => {
    const li = document.createElement("li");
    li.className = "draw-order-item";
    if (i === activeIndex) li.classList.add("is-active");

    const pos = document.createElement("span");
    pos.className = "draw-order-item__pos";
    pos.textContent = String(i + 1);

    const label = document.createElement("button");
    label.type = "button";
    label.className = "draw-order-item__label";
    label.textContent = `Frame ${frameLabelAt(i)}`;
    label.addEventListener("click", () => selectFrame(i));

    const actions = document.createElement("div");
    actions.className = "draw-order-item__actions";

    const up = document.createElement("button");
    up.type = "button";
    up.className = "draw-order-item__move";
    up.textContent = "↑";
    up.title = "Earlier in cycle";
    up.disabled = i === 0;
    up.addEventListener("click", () => {
      moveFrame(i, -1);
      saveAllFrames();
      renderTabs();
      renderOrderList();
      renderGhostSelect();
      syncBoard();
      updateExport();
    });

    const down = document.createElement("button");
    down.type = "button";
    down.className = "draw-order-item__move";
    down.textContent = "↓";
    down.title = "Later in cycle";
    down.disabled = i === frameGrids.length - 1;
    down.addEventListener("click", () => {
      moveFrame(i, 1);
      saveAllFrames();
      renderTabs();
      renderOrderList();
      renderGhostSelect();
      syncBoard();
      updateExport();
    });

    actions.append(up, down);
    li.append(pos, label, actions);
    frameOrderList.appendChild(li);
  });
}

function selectFrame(index) {
  activeIndex = index;
  renderTabs();
  renderOrderList();
  syncBoard();
  updateExport();
}

function updateExport() {
  const parts = frameGrids.map((grid, i) => {
    const trimmed = gridToMesh(grid, true);
    const w = trimmed[0]?.length ?? 0;
    const h = trimmed.length;
    return [`// Cycle ${i + 1} — ${w} × ${h}`, meshToCode(i, trimmed), ""];
  });

  exportOut.value = parts.flat().join("\n").trim();

  if (frameLabel) {
    let note = "";
    if (showGhost && ghostSource === "rest") {
      note = " · ghost: sleeping bunny";
    } else if (showGhost && ghostIndex !== activeIndex) {
      note = ` · ghost: frame ${frameLabelAt(ghostIndex)}`;
    }
    frameLabel.textContent = `Editing frame ${frameLabelAt(activeIndex)}${note}`;
  }

  document.getElementById("remove-frame-btn").disabled = frameGrids.length <= MIN_FRAMES;
  document.getElementById("add-frame-btn").disabled = frameGrids.length >= MAX_FRAMES;
}

function loadFrames() {
  try {
    const raw = localStorage.getItem("bunny-draw-frames");
    if (raw) {
      const data = JSON.parse(raw);
      const { size, grids, ghostIndex: gi, showGhost: sg, ghostSource: gs } = data;
      if (size === SIZE && Array.isArray(grids) && grids.length >= MIN_FRAMES) {
        frameGrids = grids.map((rowData) => {
          const g = emptyGrid();
          for (let y = 0; y < SIZE; y++) {
            for (let x = 0; x < SIZE; x++) {
              const v = rowData[y]?.[x];
              g[y][x] = v === 1 || v === 2 ? v : 0;
            }
          }
          return g;
        });
        ghostIndex = typeof gi === "number" ? gi : 0;
        showGhost = sg !== false;
        ghostSource = gs === "rest" ? "rest" : "frame";
        if (ghostToggle) ghostToggle.checked = showGhost;
        clampGhostIndex();
        renderTabs();
        renderOrderList();
        renderGhostSelect();
        syncBoard();
        return;
      }
    }
  } catch {
    /* ignore */
  }

  for (const [i, key] of [
    [0, "bunny-draw-frame-a"],
    [1, "bunny-draw-frame-b"],
  ]) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const data = JSON.parse(raw);
      if (!Array.isArray(data) || data.length !== SIZE) continue;
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const v = data[y][x];
          frameGrids[i][y][x] = v === 1 || v === 2 ? v : 0;
        }
      }
    } catch {
      /* ignore */
    }
  }

  renderTabs();
  renderOrderList();
  renderGhostSelect();
  syncBoard();
}

board.addEventListener("pointerdown", (e) => {
  const target = e.target.closest(".draw-cell");
  if (!target) return;
  isDrawing = true;
  board.setPointerCapture(e.pointerId);
  paintValue = valueForTool();
  applyAt(target);
  saveAllFrames();
  updateExport();
});

board.addEventListener("pointermove", (e) => {
  if (!isDrawing) return;
  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest(".draw-cell");
  if (!target || !board.contains(target)) return;
  applyAt(target);
});

board.addEventListener("pointerup", endStroke);
board.addEventListener("pointercancel", endStroke);

function endStroke() {
  if (!isDrawing) return;
  isDrawing = false;
  saveAllFrames();
  updateExport();
}

document.querySelectorAll("[data-tool]").forEach((btn) => {
  btn.addEventListener("click", () => {
    tool = btn.dataset.tool;
    document.querySelectorAll("[data-tool]").forEach((b) => {
      const active = b === btn;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
  });
});

ghostToggle?.addEventListener("change", () => {
  showGhost = ghostToggle.checked;
  renderGhostSelect();
  syncBoard();
  saveAllFrames();
  updateExport();
});

ghostSelect?.addEventListener("change", () => {
  if (ghostSelect.value === "rest") {
    ghostSource = "rest";
  } else {
    ghostSource = "frame";
    ghostIndex = Number(ghostSelect.value);
    clampGhostIndex();
  }
  syncBoard();
  saveAllFrames();
  updateExport();
});

document.getElementById("add-frame-btn")?.addEventListener("click", () => {
  if (frameGrids.length >= MAX_FRAMES) return;
  frameGrids.push(emptyGrid());
  activeIndex = frameGrids.length - 1;
  saveAllFrames();
  renderTabs();
  renderOrderList();
  renderGhostSelect();
  syncBoard();
  updateExport();
});

document.getElementById("remove-frame-btn")?.addEventListener("click", () => {
  if (frameGrids.length <= MIN_FRAMES) return;
  frameGrids.splice(activeIndex, 1);
  adjustIndexAfterRemove(activeIndex);
  saveAllFrames();
  renderTabs();
  renderOrderList();
  renderGhostSelect();
  syncBoard();
  updateExport();
});

document.getElementById("clear-btn")?.addEventListener("click", () => {
  const grid = currentGrid();
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) grid[y][x] = 0;
  }
  syncBoard();
  saveAllFrames();
  updateExport();
});

document.getElementById("export-btn")?.addEventListener("click", updateExport);

document.getElementById("publish-game-btn")?.addEventListener("click", () => {
  const trimmed = frameGrids.map((g) => gridToMesh(g, true)).filter((r) => r.length);
  const cycle = buildRunFrames(trimmed);
  if (cycle.length < 2) return;
  cacheBunnyRunForGame(cycle, loadPreviewSpeed());
  downloadRunFramesModule(cycle, loadPreviewSpeed(), BUNNY_BUILD);
});

document.getElementById("animate-btn")?.addEventListener("click", () => {
  saveAllFrames();
});

document.getElementById("copy-btn")?.addEventListener("click", async () => {
  const text = exportOut.value;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    exportOut.select();
    document.execCommand("copy");
  }
});

buildBoard();
loadFrames();
updateExport();
