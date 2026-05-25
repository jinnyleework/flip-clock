/** Align and sequence hand-drawn frames for animation. */

function frameWidth(rows) {
  return Math.max(0, ...rows.map((r) => r.length));
}

function normalizeRows(rows) {
  const w = frameWidth(rows);
  if (!w) return [];
  return rows.map((r) => r.padEnd(w, "0"));
}

function contentBounds(rows) {
  let top = rows.length;
  let bottom = 0;
  let left = frameWidth(rows);
  let right = 0;
  let pixels = 0;

  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      if (rows[y][x] !== "0") {
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        left = Math.min(left, x);
        right = Math.max(right, x);
        pixels++;
      }
    }
  }

  if (pixels === 0 || left > right) return null;
  return { top, bottom, left, right, pixels };
}

function trimToContent(rows) {
  const b = contentBounds(rows);
  if (!b) return [];
  return rows
    .slice(b.top, b.bottom + 1)
    .map((row) => row.slice(b.left, b.right + 1));
}

/** Merge sparse/truncated frames onto the fullest frame in the set. */
function repairSparseFrames(frames) {
  const bounds = frames.map((f) => contentBounds(f));
  const maxPixels = Math.max(...bounds.map((b) => b?.pixels ?? 0));
  if (maxPixels < 1) return frames;

  const template = frames[bounds.findIndex((b) => b?.pixels === maxPixels)];
  const templateW = frameWidth(template);

  return frames.map((frame) => {
    const b = contentBounds(frame);
    if (!b || b.pixels >= maxPixels * 0.65) return normalizeRows(frame);

    const h = Math.max(frame.length, template.length);
    const out = [];

    for (let y = 0; y < h; y++) {
      const row = (frame[y] ?? "").padEnd(templateW, "0");
      const base = (template[y] ?? "").padEnd(templateW, "0");
      let merged = "";
      for (let x = 0; x < templateW; x++) {
        merged += row[x] !== "0" ? row[x] : base[x];
      }
      out.push(merged);
    }

    return out;
  });
}

function placeFrame(frame, width, height) {
  const rows = normalizeRows(frame);
  const fh = rows.length;
  const fw = frameWidth(rows);
  const out = Array.from({ length: height }, () => Array(width).fill("0"));
  const offsetY = height - fh;
  const offsetX = 0;

  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      out[offsetY + y][offsetX + x] = rows[y][x];
    }
  }

  return out.map((row) => row.join(""));
}

/** Pad every frame to the same grid; feet and left edge aligned. */
export function alignFrames(frames) {
  const trimmed = frames
    .map((f) => trimToContent(normalizeRows(f)))
    .filter((f) => f.length && frameWidth(f));

  if (!trimmed.length) return [];

  const repaired = repairSparseFrames(
    trimmed.map((f) => {
      const h = Math.max(...trimmed.map((t) => t.length));
      const w = Math.max(...trimmed.map((t) => frameWidth(t)));
      return placeFrame(f, w, h);
    }),
  );

  const height = Math.max(...repaired.map((f) => f.length));
  const width = Math.max(...repaired.map((f) => frameWidth(f)));

  return repaired.map((frame) => placeFrame(frame, width, height));
}

/** Run cycle through all edge-state frames in order, then loop. */
export function buildRunFrames(...frames) {
  const aligned = alignFrames(frames.flat());
  return aligned.length ? aligned : [];
}
