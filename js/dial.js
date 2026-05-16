const SEGMENT_COUNT = 48;
const ARC_START = 210;
const ARC_SWEEP = 300;
const CENTER = 110;
const SEGMENT_RADIUS = 96;
const SEGMENT_WIDTH = 5;
const SEGMENT_HEIGHT = 12;

const dial = document.getElementById("dial");
const track = document.querySelector("[data-segment-track]");
const knob = document.querySelector("[data-dial-knob]");
const dot = document.querySelector("[data-dial-dot]");

let value = 0.7;
let dragging = false;

function polarToXY(deg, radius) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.cos(rad),
    y: CENTER + radius * Math.sin(rad),
  };
}

function buildSegments() {
  const ns = "http://www.w3.org/2000/svg";

  const startCap = document.createElementNS(ns, "circle");
  startCap.setAttribute("class", "dial__segment-cap");
  startCap.setAttribute("data-cap", "start");
  startCap.setAttribute("r", "2.5");
  const endCap = startCap.cloneNode();
  endCap.setAttribute("data-cap", "end");

  track.append(startCap, endCap);

  for (let i = 0; i < SEGMENT_COUNT; i++) {
    const rect = document.createElementNS(ns, "rect");
    const angle = ARC_START + (i / (SEGMENT_COUNT - 1)) * ARC_SWEEP;
    const { x, y } = polarToXY(angle, SEGMENT_RADIUS);

    rect.setAttribute("class", "dial__segment");
    rect.setAttribute("data-index", String(i));
    rect.setAttribute("width", String(SEGMENT_WIDTH));
    rect.setAttribute("height", String(SEGMENT_HEIGHT));
    rect.setAttribute("rx", "1.2");
    rect.setAttribute(
      "transform",
      `translate(${x - SEGMENT_WIDTH / 2} ${y - SEGMENT_HEIGHT / 2}) rotate(${angle} ${SEGMENT_WIDTH / 2} ${SEGMENT_HEIGHT / 2})`
    );
    track.appendChild(rect);
  }
}

function arcPosition(deg) {
  const endAngle = (ARC_START + ARC_SWEEP) % 360;

  if (deg >= ARC_START) {
    return Math.max(0, Math.min(1, (deg - ARC_START) / ARC_SWEEP));
  }
  if (deg <= endAngle) {
    return Math.max(0, Math.min(1, (deg + 360 - ARC_START) / ARC_SWEEP));
  }

  const toStart = Math.min(
    Math.abs(deg - ARC_START),
    360 - Math.abs(deg - ARC_START)
  );
  const toEnd = Math.min(Math.abs(deg - endAngle), 360 - Math.abs(deg - endAngle));
  return toStart < toEnd ? 0 : 1;
}

function angleFromPointer(clientX, clientY) {
  const rect = dial.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = clientX - cx;
  const dy = clientY - cy;
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (deg < 0) deg += 360;
  return deg;
}

function render() {
  const litCount = Math.round(value * (SEGMENT_COUNT - 1));

  track.querySelectorAll(".dial__segment").forEach((seg, i) => {
    seg.classList.toggle("is-active", i <= litCount);
  });

  const startPos = polarToXY(ARC_START, SEGMENT_RADIUS + 14);
  const endPos = polarToXY(ARC_START + ARC_SWEEP, SEGMENT_RADIUS + 14);
  const startCap = track.querySelector('[data-cap="start"]');
  const endCap = track.querySelector('[data-cap="end"]');
  startCap.setAttribute("cx", String(startPos.x));
  startCap.setAttribute("cy", String(startPos.y));
  endCap.setAttribute("cx", String(endPos.x));
  endCap.setAttribute("cy", String(endPos.y));
  const atMax = litCount >= SEGMENT_COUNT - 1;
  endCap.classList.toggle("is-active", atMax);
  endCap.classList.toggle("is-complete", atMax);

  knob.style.transform = `rotate(${ARC_START + value * ARC_SWEEP}deg)`;

  const percent = Math.round(value * 100);
  dial.setAttribute("aria-valuenow", String(percent));
}

function setValueFromAngle(deg) {
  value = Math.max(0, Math.min(1, arcPosition(deg)));
  render();
}

function onPointerDown(event) {
  dragging = true;
  dial.classList.add("is-dragging");
  knob.setPointerCapture(event.pointerId);
  setValueFromAngle(angleFromPointer(event.clientX, event.clientY));
}

function onPointerMove(event) {
  if (!dragging) return;
  setValueFromAngle(angleFromPointer(event.clientX, event.clientY));
}

function onPointerUp(event) {
  dragging = false;
  dial.classList.remove("is-dragging");
  if (knob.hasPointerCapture(event.pointerId)) {
    knob.releasePointerCapture(event.pointerId);
  }
}

function onKeyDown(event) {
  const step = event.shiftKey ? 0.05 : 0.02;
  if (event.key === "ArrowRight" || event.key === "ArrowUp") {
    event.preventDefault();
    value = Math.min(1, value + step);
    render();
  } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
    event.preventDefault();
    value = Math.max(0, value - step);
    render();
  }
}

buildSegments();
render();

knob.addEventListener("pointerdown", onPointerDown);
knob.addEventListener("pointermove", onPointerMove);
knob.addEventListener("pointerup", onPointerUp);
knob.addEventListener("pointercancel", onPointerUp);
knob.addEventListener("keydown", onKeyDown);
