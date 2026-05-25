/** Export bunny animation for portfolio (GIF, sprite sheet, WebM). */

const INK = "#171717";
const PAPER = "#ffffff";

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** @param {string[]} rows @param {number} scale pixels per mesh cell */
export function meshToCanvas(rows, scale = 16) {
  const h = rows.length;
  const w = rows[0].length;
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = INK;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rows[y][x] === "1") {
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }

  ctx.fillStyle = PAPER;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rows[y][x] === "2") {
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }

  return canvas;
}

function canvasToBlob(canvas, type = "image/png") {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type);
  });
}

export async function exportSpriteSheet(frames, scale = 16) {
  if (!frames.length) return;

  const h = frames[0].length;
  const w = frames[0][0].length;
  const sheet = document.createElement("canvas");
  sheet.width = w * scale * frames.length;
  sheet.height = h * scale;
  const ctx = sheet.getContext("2d");
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, sheet.width, sheet.height);

  frames.forEach((rows, i) => {
    const frame = meshToCanvas(rows, scale);
    ctx.drawImage(frame, i * w * scale, 0);
  });

  const blob = await canvasToBlob(sheet);
  downloadBlob(blob, "bunny-sprite-sheet.png");
}

export async function exportGif(frames, frameMs, scale = 16) {
  const { GIFEncoder, quantize, applyPalette } = await import(
    "https://esm.sh/gifenc@1.0.3"
  );

  const enc = GIFEncoder();
  const delay = Math.max(20, Math.round(frameMs / 10));

  for (const rows of frames) {
    const c = meshToCanvas(rows, scale);
    const ctx = c.getContext("2d");
    const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    enc.writeFrame(index, width, height, palette, 0, 0, false, delay);
  }

  enc.finish();
  const bytes = enc.bytes();
  downloadBlob(new Blob([bytes], { type: "image/gif" }), "bunny-run.gif");
}

export async function exportWebm(frames, frameMs, scale = 16) {
  const h = frames[0].length;
  const w = frames[0][0].length;
  const canvas = document.createElement("canvas");
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");

  const fps = 1000 / frameMs;
  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm",
  });

  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };

  const done = new Promise((resolve) => {
    recorder.onstop = () => {
      downloadBlob(new Blob(chunks, { type: "video/webm" }), "bunny-run.webm");
      resolve();
    };
  });

  recorder.start();

  for (const rows of frames) {
    const frame = meshToCanvas(rows, scale);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(frame, 0, 0);
    await new Promise((r) => setTimeout(r, frameMs));
  }

  recorder.stop();
  await done;
}

function framesToModuleSource(frames, frameMs, build) {
  const blocks = frames
    .map(
      (rows, i) =>
        `/** Cycle ${i + 1} — ${rows[0].length} × ${rows.length} */\nexport const BUNNY_RUN_FRAME_${i + 1} = [\n${rows.map((r) => `  "${r}",`).join("\n")}\n];`,
    )
    .join("\n\n");
  const names = frames.map((_, i) => `BUNNY_RUN_FRAME_${i + 1}`).join(", ");
  return `/** Committed run cycle — sync from bunny.html (Download frames .js) or .bunny-export.json */\nexport const BUNNY_RUN_BUILD = ${JSON.stringify(build)};\nexport const BUNNY_RUN_FRAME_MS = ${frameMs};\n\n${blocks}\n\nexport const BUNNY_RUN_FRAMES = [${names}];\n`;
}

export function downloadRunFramesModule(frames, frameMs, build) {
  if (frames.length < 2) return false;
  const blob = new Blob([framesToModuleSource(frames, frameMs, build)], {
    type: "text/javascript",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bunny-run-frames.js";
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

export function initBunnyExport({ getFrames, getFrameMs, getScale, getBuild }) {
  const setStatus = (msg) => {
    const el = document.getElementById("export-status");
    if (el) el.textContent = msg;
  };

  const run = async (fn, label, ext) => {
    const frames = getFrames();
    if (frames.length < 2) {
      setStatus("Draw at least 2 frames on the editor first.");
      return;
    }
    setStatus(`Building ${label}…`);
    try {
      await fn(frames, getFrameMs(), getScale());
      setStatus(`Downloaded bunny-run.${ext}`);
    } catch (err) {
      console.error(err);
      setStatus(`Export failed: ${err.message}`);
    }
  };

  document.getElementById("export-gif-btn")?.addEventListener("click", () => {
    run(exportGif, "GIF", "gif");
  });

  document.getElementById("export-sheet-btn")?.addEventListener("click", () => {
    run(exportSpriteSheet, "sprite sheet", "png");
  });

  document.getElementById("export-webm-btn")?.addEventListener("click", () => {
    run(exportWebm, "video", "webm");
  });

  document.getElementById("export-frames-js-btn")?.addEventListener("click", () => {
    const frames = getFrames();
    if (frames.length < 2) {
      setStatus("Draw at least 2 frames on the editor first.");
      return;
    }
    const ok = downloadRunFramesModule(frames, getFrameMs(), getBuild?.() ?? "unknown");
    setStatus(
      ok
        ? "Downloaded bunny-run-frames.js — drop in clock/js/art/, then run emit + portfolio sync."
        : "Could not build frames file.",
    );
  });
}
