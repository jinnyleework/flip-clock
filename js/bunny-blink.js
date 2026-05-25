/** Periodic eye blink every N full run cycles. */

export const BLINK_EVERY_CYCLES = 4;
export const BLINK_MS = 110;

export function createBlinkState() {
  return { runCycles: 0, until: 0 };
}

/** Call when the run animation wraps to frame 0. */
export function onRunCycleComplete(state, now = performance.now()) {
  state.runCycles += 1;
  if (state.runCycles % BLINK_EVERY_CYCLES === 0) {
    state.until = now + BLINK_MS;
  }
}

export function meshWithBlink(rows, state, now = performance.now()) {
  if (!rows?.length || now >= state.until) return rows;
  return rows.map((row) => row.replace(/2/g, "1"));
}
