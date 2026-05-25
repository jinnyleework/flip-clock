import { CARROT_MESH, GAME_PALETTE } from "./art/bunny-game-obstacles.js";

const CARROT_CELL_PX = 4;
const CARROT_GRAVITY = 2400;
const CARROT_FLOOR_BOUNCE = 0.28;

function meshSize(rows) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  return { w, h };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function renderColorArtSized(container, rows, palette, px) {
  const cols = rows[0].length;
  const rowCount = rows.length;

  container.classList.add("pixel-canvas--color");
  container.style.display = "grid";
  container.style.gridTemplateColumns = `repeat(${cols}, ${px}px)`;
  container.style.gridTemplateRows = `repeat(${rowCount}, ${px}px)`;
  container.style.width = `${cols * px}px`;
  container.style.height = `${rowCount * px}px`;

  const fragment = document.createDocumentFragment();
  for (const row of rows) {
    for (const cell of row) {
      const pixel = document.createElement("span");
      pixel.className = "pixel-canvas__cell";
      const color = palette[cell];
      if (color) pixel.style.backgroundColor = color;
      fragment.appendChild(pixel);
    }
  }
  container.replaceChildren(fragment);
}

export function initCarrotDrops(playground, { cellPx = CARROT_CELL_PX } = {}) {
  const carrotSize = meshSize(CARROT_MESH);
  const carrotW = carrotSize.w * cellPx;
  const carrotH = carrotSize.h * cellPx;

  let placedCarrot = null;
  let chaseTarget = null;
  let cursorEnabled = false;

  const carrotCursor = createCarrotEl("bunny-playground__carrot-cursor");
  document.body.appendChild(carrotCursor);

  function createCarrotEl(className) {
    const el = document.createElement("div");
    el.className = className;
    el.style.width = `${carrotW}px`;
    el.style.height = `${carrotH}px`;

    const canvas = document.createElement("div");
    canvas.className = "pixel-canvas pixel-canvas--color";
    renderColorArtSized(canvas, CARROT_MESH, GAME_PALETTE, cellPx);
    el.appendChild(canvas);
    return el;
  }

  function floorY() {
    return window.innerHeight - carrotH - 8;
  }

  function applyCarrotTransform() {
    if (!placedCarrot) return;
    placedCarrot.el.style.transform = `translate(${placedCarrot.x}px, ${placedCarrot.y}px)`;
  }

  function syncChaseTarget() {
    if (placedCarrot?.grounded) {
      chaseTarget = {
        x: placedCarrot.x + carrotW / 2,
        y: placedCarrot.y + carrotH,
      };
      return;
    }
    chaseTarget = null;
  }

  function setCursor(clientX, clientY, enabled) {
    carrotCursor.style.transform = `translate(${clientX - carrotW / 2}px, ${clientY - carrotH + 2}px)`;

    if (cursorEnabled === enabled) return;
    cursorEnabled = enabled;
    playground.classList.toggle("is-carrot-cursor", enabled);
    carrotCursor.classList.toggle("is-visible", enabled);
  }

  function spawnCarrot(clientX, clientY) {
    placedCarrot?.el?.remove();

    const el = createCarrotEl("bunny-playground__carrot bunny-playground__carrot--placed");
    el.style.zIndex = "5";
    playground.appendChild(el);

    placedCarrot = {
      el,
      x: clamp(clientX - carrotW / 2, 0, window.innerWidth - carrotW),
      y: clamp(clientY - carrotH * 0.2, 0, floorY()),
      vx: 0,
      vy: 0,
      grounded: false,
    };

    chaseTarget = null;
    applyCarrotTransform();
  }

  function eatCarrot() {
    placedCarrot?.el?.remove();
    placedCarrot = null;
    chaseTarget = null;
  }

  function isBunnyTarget(target) {
    return Boolean(target?.closest?.(".bunny-playground__bunny"));
  }

  function isUiTarget(target) {
    return Boolean(target?.closest?.(".bunny-playground__back a"));
  }

  playground.addEventListener("pointermove", (e) => {
    const enabled = !isBunnyTarget(e.target) && !isUiTarget(e.target);
    setCursor(e.clientX, e.clientY, enabled);
  });

  playground.addEventListener("pointerenter", (e) => {
    const enabled = !isBunnyTarget(e.target) && !isUiTarget(e.target);
    setCursor(e.clientX, e.clientY, enabled);
  });

  playground.addEventListener("pointerleave", () => {
    cursorEnabled = false;
    playground.classList.remove("is-carrot-cursor");
    carrotCursor.classList.remove("is-visible");
  });

  playground.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (isBunnyTarget(e.target) || isUiTarget(e.target)) return;
    spawnCarrot(e.clientX, e.clientY);
  });

  return {
    getChaseTarget: () => chaseTarget,
    eatCarrot,
    update(dt) {
      if (!placedCarrot || placedCarrot.grounded) return;

      placedCarrot.vy += CARROT_GRAVITY * dt;
      placedCarrot.x += placedCarrot.vx * dt;
      placedCarrot.y += placedCarrot.vy * dt;

      const floor = floorY();
      placedCarrot.x = clamp(placedCarrot.x, 0, window.innerWidth - carrotW);

      if (placedCarrot.y >= floor) {
        placedCarrot.y = floor;
        if (placedCarrot.vy > 100) {
          placedCarrot.vy = -placedCarrot.vy * CARROT_FLOOR_BOUNCE;
          placedCarrot.vx *= 0.88;
        } else {
          placedCarrot.vy = 0;
          placedCarrot.vx *= 0.65;
          placedCarrot.grounded = true;
          syncChaseTarget();
        }
      }

      applyCarrotTransform();
    },
    onResize() {
      if (!placedCarrot) return;
      const floor = floorY();
      if (placedCarrot.y >= floor - 2) {
        placedCarrot.y = floor;
        placedCarrot.vy = 0;
        placedCarrot.grounded = true;
      }
      placedCarrot.x = clamp(placedCarrot.x, 0, window.innerWidth - carrotW);
      applyCarrotTransform();
      syncChaseTarget();
    },
  };
}
