import { buildRunFrames } from "./art/bunny-frames.js";
import {
  createBlinkState,
  meshWithBlink,
  onRunCycleComplete,
} from "./bunny-blink.js";
import { BUNNY_REST_MESH } from "./art/bunny.js";
import { BUNNY_RUN_FRAMES } from "./art/bunny-run-frames.js";
import { initCarrotDrops } from "./bunny-playground-carrots.js";
import { renderMesh } from "./pixel-renderer.js";

const BUNNY_COUNT = 5;
const BASE_CELL_PX = 4;
const FRAME_MS = 200;
const DRAG_FRAME_MS = 90;
const GRAVITY = 2200;
const HOP_VY = -520;
const HOP_VX = 140;
const WALL_BOUNCE = 0.55;
const FLOOR_BOUNCE = 0.35;
const DRAG_THROW = 0.85;
const MIN_HOP_GAP = 900;
const MAX_HOP_GAP = 2800;
const CHASE_SPEED = 300;
const CHASE_HOP_GAP = 420;
const EAT_DISTANCE = 28;
const RESTING_BUNNY_GAP = 16;
const REST_START_CHANCE = 0.4;
const REST_MIN_MS = 2600;
const REST_MAX_MS = 5200;
const RUN_MIN_MS = 3200;
const RUN_MAX_MS = 7600;
const SPECIAL_BUNNY_FEEDS = 3;
const HEART_EMOTE_MS = 1200;

const playground = document.getElementById("playground");
const frames = buildRunFrames(BUNNY_RUN_FRAMES);
const RESTING_MESH = BUNNY_REST_MESH;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function pickRestingSpawnX(width) {
  const minX = 16;
  const maxX = Math.max(minX, window.innerWidth - width - 16);

  for (let i = 0; i < 24; i += 1) {
    const x = rand(minX, maxX);
    const hasSpace = restingSpawnXs.every((otherX) => Math.abs(otherX - x) >= width + RESTING_BUNNY_GAP);
    if (hasSpace) {
      restingSpawnXs.push(x);
      return x;
    }
  }

  const fallback = clamp(
    minX + restingSpawnXs.length * (width + RESTING_BUNNY_GAP),
    minX,
    maxX,
  );
  restingSpawnXs.push(fallback);
  return fallback;
}

class Bunny {
  constructor(index) {
    const cols = frames[0][0].length;
    const rows = frames[0].length;
    this.cellPx = BASE_CELL_PX;
    this.w = cols * this.cellPx;
    this.h = rows * this.cellPx;

    this.x = rand(0.08, 0.82) * window.innerWidth;
    this.y = rand(0.35, 0.75) * (window.innerHeight - this.h);
    this.vx = rand(-HOP_VX, HOP_VX);
    this.vy = 0;
    this.facing = this.vx >= 0 ? 1 : -1;

    this.frameIndex = Math.floor(Math.random() * frames.length);
    this.lastFrameTick = 0;
    this.blinkState = createBlinkState();
    this.blinkState.runCycles = Math.floor(Math.random() * 3);

    this.dragging = false;
    this.pointerId = null;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.lastPointerTime = 0;
    this.throwVx = 0;
    this.throwVy = 0;
    this.isGolden = index === goldenIndex;
    this.restCapable = true;
    this.isResting = Math.random() < REST_START_CHANCE;
    this.stateSwitchAt = 0;
    this.feedCount = 0;
    this.heartTimeout = 0;

    if (this.isResting) {
      this.x = pickRestingSpawnX(this.w);
      this.y = window.innerHeight - this.h - 8;
      this.vx = 0;
      this.vy = 0;
      this.facing = Math.random() < 0.5 ? 1 : -1;
    }

    this.nextHopAt = performance.now() + rand(MIN_HOP_GAP, MAX_HOP_GAP);
    this.grounded = true;
    this.zIndex = 10 + index;
    this.scheduleNextSwitch();

    this.el = document.createElement("div");
    this.el.className = "bunny-playground__bunny";
    if (this.isGolden) {
      this.el.classList.add("bunny-playground__bunny--golden");
    }
    this.el.style.width = `${this.w}px`;
    this.el.style.height = `${this.h}px`;
    this.el.style.zIndex = String(this.zIndex);

    this.canvas = document.createElement("div");
    this.canvas.className = "pixel-canvas pixel-canvas--mesh";
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", this.isGolden ? "Golden pixel bunny" : "Pixel bunny");
    this.canvas.style.width = `${this.w}px`;

    this.hearts = document.createElement("div");
    this.hearts.className = "bunny-playground__hearts";
    for (let i = 0; i < 3; i += 1) {
      const heart = document.createElement("span");
      heart.className = "bunny-playground__heart";
      this.hearts.appendChild(heart);
    }

    this.sleep = document.createElement("div");
    this.sleep.className = "bunny-playground__sleep";
    for (let i = 0; i < 3; i += 1) {
      const z = document.createElement("span");
      z.className = "bunny-playground__sleep-z";
      this.sleep.appendChild(z);
    }

    this.alert = document.createElement("div");
    this.alert.className = "bunny-playground__alert";
    const alertMark = document.createElement("span");
    alertMark.className = "bunny-playground__alert-mark";
    this.alert.appendChild(alertMark);

    this.el.appendChild(this.alert);
    this.el.appendChild(this.sleep);
    this.el.appendChild(this.hearts);
    this.el.appendChild(this.canvas);
    this.el.classList.toggle("is-resting", this.isResting);

    this.el.addEventListener("pointerdown", (e) => this.onPointerDown(e));
    playground.appendChild(this.el);

    this.draw(performance.now());
    this.applyTransform();
  }

  floorY() {
    return window.innerHeight - this.h - 8;
  }

  draw(now) {
    const rows =
      this.isResting
        ? RESTING_MESH
        : meshWithBlink(frames[this.frameIndex], this.blinkState, now);
    renderMesh(this.canvas, rows);
  }

  setResting(resting) {
    this.isResting = resting;
    this.el.classList.toggle("is-resting", resting);
  }

  scheduleNextSwitch(now = performance.now()) {
    this.stateSwitchAt =
      now + rand(this.isResting ? REST_MIN_MS : RUN_MIN_MS, this.isResting ? REST_MAX_MS : RUN_MAX_MS);
  }

  setFacing(direction) {
    this.facing = direction >= 0 ? 1 : -1;
    this.el.classList.toggle("is-flipped", this.facing < 0);
  }

  setFacingFromVelocity() {
    if (Math.abs(this.vx) > 20) {
      this.facing = this.vx > 0 ? 1 : -1;
    }
    this.el.classList.toggle("is-flipped", this.facing < 0);
  }

  onPointerDown(e) {
    e.preventDefault();
    e.stopPropagation();

    this.setResting(false);
    this.frameIndex = 0;
    this.scheduleNextSwitch(performance.now());
    this.dragging = true;
    this.pointerId = e.pointerId;
    this.el.classList.add("is-dragging");
    this.el.setPointerCapture(e.pointerId);

    const rect = this.el.getBoundingClientRect();
    this.dragOffsetX = e.clientX - rect.left;
    this.dragOffsetY = e.clientY - rect.top;

    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.lastPointerTime = performance.now();
    this.throwVx = 0;
    this.throwVy = 0;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
  }

  onPointerMove(e) {
    if (!this.dragging || e.pointerId !== this.pointerId) return;

    const now = performance.now();
    const dt = Math.max(1, now - this.lastPointerTime);
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;

    this.throwVx = (dx / dt) * 1000;
    this.throwVy = (dy / dt) * 1000;
    if (Math.abs(dx) > 0.5) this.setFacing(dx);

    this.x = e.clientX - this.dragOffsetX;
    this.y = e.clientY - this.dragOffsetY;

    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.lastPointerTime = now;
    this.applyTransform();
  }

  onPointerUp(e) {
    if (!this.dragging || e.pointerId !== this.pointerId) return;

    this.dragging = false;
    this.pointerId = null;
    this.el.classList.remove("is-dragging");
    if (this.el.hasPointerCapture(e.pointerId)) {
      this.el.releasePointerCapture(e.pointerId);
    }

    this.vx = this.throwVx * DRAG_THROW;
    this.vy = this.throwVy * DRAG_THROW;
    if (Math.abs(this.throwVx) > 0.5) this.setFacing(this.throwVx);
    this.setFacingFromVelocity();
    this.nextHopAt = performance.now() + rand(MIN_HOP_GAP, MAX_HOP_GAP);
  }

  tryHop(now) {
    if (this.dragging || !this.grounded || now < this.nextHopAt) return;

    this.vy = HOP_VY * rand(0.85, 1.15);
    this.vx += rand(-HOP_VX, HOP_VX);
    this.vx = clamp(this.vx, -HOP_VX * 1.4, HOP_VX * 1.4);
    this.grounded = false;
    this.nextHopAt = now + rand(MIN_HOP_GAP, MAX_HOP_GAP);
    this.setFacingFromVelocity();
  }

  chasePhysics(dt, now, target) {
    if (this.isResting) {
      this.setResting(false);
      this.frameIndex = 0;
    }

    const cx = this.x + this.w * 0.5;
    const dx = target.x - cx;
    const dist = Math.abs(dx);

    if (dist < EAT_DISTANCE) {
      carrotSystem?.eatCarrot();
      this.handleFed(now);
      this.vx *= 0.5;
      this.nextHopAt = now + rand(MIN_HOP_GAP, MAX_HOP_GAP);
      this.scheduleNextSwitch(now);
      return;
    }

    this.vx = clamp(dx * 5, -CHASE_SPEED, CHASE_SPEED);
    this.setFacingFromVelocity();

    if (this.grounded && now >= this.nextHopAt) {
      this.vy = HOP_VY * 0.72;
      this.grounded = false;
      this.nextHopAt = now + CHASE_HOP_GAP + rand(0, 180);
    }

    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const floor = this.floorY();
    if (this.y >= floor) {
      this.y = floor;
      if (this.vy > 80) {
        this.vy = -this.vy * 0.25;
      } else {
        this.vy = 0;
        this.grounded = true;
      }
    } else {
      this.grounded = false;
    }

    this.x = clamp(this.x, 0, window.innerWidth - this.w);
  }

  resolveRestOverlap() {
    const thisCenter = this.x + this.w / 2;

    for (const other of bunnies) {
      if (other === this || !other.isResting) continue;

      const otherCenter = other.x + other.w / 2;
      const distance = thisCenter - otherCenter;
      const minDistance = (this.w + other.w) / 2 + RESTING_BUNNY_GAP;
      const overlap = minDistance - Math.abs(distance);

      if (overlap <= 0) continue;
      this.x += distance <= 0 ? -overlap * 0.5 : overlap * 0.5;
    }

    this.x = clamp(this.x, 0, window.innerWidth - this.w);
  }

  updatePhysics(dt, now) {
    if (this.dragging) return;

    if (this.isResting) {
      this.x = clamp(this.x, 0, window.innerWidth - this.w);
      this.y = this.floorY();
      this.vx = 0;
      this.vy = 0;
      this.grounded = true;
      this.resolveRestOverlap();
      if (now >= this.stateSwitchAt) {
        this.setResting(false);
        this.frameIndex = 0;
        this.nextHopAt = now + rand(150, 650);
        this.scheduleNextSwitch(now);
      }
      return;
    }

    const target = getChaseTarget();
    if (target) {
      this.chasePhysics(dt, now, target);
      return;
    }

    if (this.restCapable && now >= this.stateSwitchAt && this.grounded && Math.abs(this.vx) < 40) {
      this.setResting(true);
      this.vx = 0;
      this.vy = 0;
      this.scheduleNextSwitch(now);
      return;
    }

    this.tryHop(now);

    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const floor = this.floorY();
    const maxX = window.innerWidth - this.w;

    if (this.y >= floor) {
      this.y = floor;
      if (this.vy > 120) {
        this.vy = -this.vy * FLOOR_BOUNCE;
        this.vx *= 0.92;
      } else {
        this.vy = 0;
        this.grounded = true;
      }
    } else {
      this.grounded = false;
    }

    if (this.x <= 0) {
      this.x = 0;
      this.vx = Math.abs(this.vx) * WALL_BOUNCE;
      this.facing = 1;
    } else if (this.x >= maxX) {
      this.x = maxX;
      this.vx = -Math.abs(this.vx) * WALL_BOUNCE;
      this.facing = -1;
    }

    this.setFacingFromVelocity();
  }

  updateAnimation(now) {
    if (this.isResting) {
      this.draw(now);
      return;
    }

    const frameMs = this.dragging ? DRAG_FRAME_MS : FRAME_MS;
    if (now - this.lastFrameTick < frameMs) return;

    const next = (this.frameIndex + 1) % frames.length;
    if (next === 0) onRunCycleComplete(this.blinkState, now);
    this.frameIndex = next;
    this.lastFrameTick = now;
    this.draw(now);
  }

  handleFed() {
    if (!this.isGolden) return;

    this.feedCount += 1;
    if (this.feedCount < SPECIAL_BUNNY_FEEDS) return;

    this.feedCount = 0;
    this.playHeartEmote();
  }

  playHeartEmote() {
    window.clearTimeout(this.heartTimeout);
    this.el.classList.remove("is-emoting");
    void this.hearts.offsetWidth;
    this.el.classList.add("is-emoting");
    this.heartTimeout = window.setTimeout(() => {
      this.el.classList.remove("is-emoting");
    }, HEART_EMOTE_MS);
  }

  applyTransform() {
    this.el.style.transform = `translate(${this.x}px, ${this.y}px)`;
  }
}

let bunnies = [];
let lastTime = 0;
let carrotSystem = null;
let restingSpawnXs = [];
const reducedMotion = prefersReducedMotion();
const goldenIndex = Math.floor(Math.random() * BUNNY_COUNT);

function getChaseTarget() {
  return carrotSystem?.getChaseTarget() ?? null;
}

function bindGlobalPointer(bunny) {
  bunny.el.addEventListener("pointermove", (e) => bunny.onPointerMove(e));
  bunny.el.addEventListener("pointerup", (e) => bunny.onPointerUp(e));
  bunny.el.addEventListener("pointercancel", (e) => bunny.onPointerUp(e));
}

function spawnBunnies() {
  restingSpawnXs = [];
  bunnies = Array.from({ length: BUNNY_COUNT }, (_, i) => {
    const bunny = new Bunny(i);
    bindGlobalPointer(bunny);
    return bunny;
  });
}

function tick(now) {
  const dt = Math.min(0.032, (now - lastTime) / 1000 || 0.016);
  lastTime = now;

  for (const bunny of bunnies) {
    if (!reducedMotion) {
      bunny.updatePhysics(dt, now);
    }
    bunny.updateAnimation(now);
    bunny.applyTransform();
  }

  if (!reducedMotion) {
    carrotSystem?.update(dt);
  }

  requestAnimationFrame(tick);
}

function onResize() {
  carrotSystem?.onResize();
  for (const bunny of bunnies) {
    bunny.x = clamp(bunny.x, 0, window.innerWidth - bunny.w);
    bunny.y = clamp(bunny.y, 0, bunny.floorY());
    bunny.applyTransform();
  }
}

function init() {
  if (!frames.length) {
    playground.insertAdjacentHTML(
      "beforeend",
      '<p class="bunny-playground__hint">No bunny frames found — draw some on <a href="bunny-draw.html">bunny-draw</a>.</p>',
    );
    return;
  }

  spawnBunnies();
  carrotSystem = initCarrotDrops(playground);
  lastTime = performance.now();
  requestAnimationFrame(tick);
  window.addEventListener("resize", onResize);
}

init();
