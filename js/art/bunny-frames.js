/** Align and sequence hand-drawn frames for animation. */

function padFrame(rows, width, height) {
  const out = Array.from({ length: height }, () => Array(width).fill("0"));
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      out[y][x] = rows[y][x];
    }
  }
  return out.map((row) => row.join(""));
}

/** Pad every frame to the same grid so the bunny stays on the spot. */
export function alignFrames(frames) {
  const valid = frames.filter((f) => f?.length && f[0]?.length);
  if (!valid.length) return [];

  const height = Math.max(...valid.map((f) => f.length));
  const width = Math.max(...valid.map((f) => f[0].length));

  return valid.map((frame) => padFrame(frame, width, height));
}

/** Run cycle through all edge-state frames in order, then loop. */
export function buildRunFrames(...frames) {
  const aligned = alignFrames(frames.flat());
  return aligned.length ? aligned : [];
}
