/**
 * Reads bunny-draw-frames from the browser profile and writes js/art/bunny-run-frames.js.
 *
 * Usage:
 *   node scripts/extract-bunny-frames.mjs [baseUrl]
 *   BUNNY_BROWSER_PROFILE="…/Google/Chrome" node scripts/extract-bunny-frames.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildRunFrames } from "../js/art/bunny-frames.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clockRoot = path.join(__dirname, "..");
const baseUrl = process.argv[2] ?? "http://127.0.0.1:8766";
const outPath = path.join(clockRoot, "js/art/bunny-run-frames.js");
const exportJson = path.join(clockRoot, ".bunny-export.json");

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

function meshToModule(frames, frameMs, build) {
  const blocks = frames
    .map(
      (rows, i) =>
        `/** Cycle ${i + 1} — ${rows[0]?.length ?? 0} × ${rows.length} */\nexport const BUNNY_RUN_FRAME_${i + 1} = [\n${rows.map((r) => `  "${r}",`).join("\n")}\n];`,
    )
    .join("\n\n");
  const names = frames.map((_, i) => `BUNNY_RUN_FRAME_${i + 1}`).join(", ");
  return `/** Committed run cycle — baked for git; edit via bunny-draw.html + extract script */\nexport const BUNNY_RUN_BUILD = ${JSON.stringify(build)};\nexport const BUNNY_RUN_FRAME_MS = ${frameMs};\n\n${blocks}\n\nexport const BUNNY_RUN_FRAMES = [${names}];\n`;
}

async function extractFromBrowser() {
  const userDataDir =
    process.env.BUNNY_BROWSER_PROFILE ??
    `${process.env.HOME}/Library/Application Support/Cursor/Partitions/cursor-browser`;

  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    channel: process.env.BUNNY_BROWSER_PROFILE ? undefined : "chrome",
  });
  const page = context.pages()[0] ?? (await context.newPage());

  for (const host of [baseUrl, "http://localhost:8766", "http://127.0.0.1:8766"]) {
    try {
      await page.goto(`${host}/bunny-draw.html`, { waitUntil: "domcontentloaded", timeout: 8000 });
      const payload = await page.evaluate(() => {
        const raw = localStorage.getItem("bunny-draw-frames");
        if (!raw) return null;
        const data = JSON.parse(raw);
        const grids = data.grids;
        if (!Array.isArray(grids) || grids.length < 2) return null;
        let frameMs = 280;
        const speed = Number(localStorage.getItem("bunny-preview-speed"));
        if (speed >= 80 && speed <= 800) frameMs = speed;
        return { grids, frameMs, build: `draw-export-${grids.length}f`, host: location.origin };
      });
      if (payload?.grids?.length >= 2) {
        await context.close();
        const trimmed = payload.grids
          .map((g) => trimMesh(gridToRows(g)))
          .filter((r) => r.length);
        const frames = buildRunFrames(trimmed);
        return {
          frames,
          frameMs: payload.frameMs,
          build: `${payload.build}-aligned`,
          source: `localStorage@${payload.host}`,
        };
      }
    } catch {
      /* try next host */
    }
  }

  await context.close();
  return null;
}

let payload = await extractFromBrowser();

if (!payload && fs.existsSync(exportJson)) {
  const data = JSON.parse(fs.readFileSync(exportJson, "utf8"));
  if (Array.isArray(data.frames) && data.frames.length >= 2) {
    const aligned = buildRunFrames(data.frames);
    payload = {
      frames: aligned.length ? aligned : data.frames,
      frameMs: data.frameMs ?? 280,
      build: data.build ?? "json-export",
      source: ".bunny-export.json",
    };
  }
}

if (!payload?.frames?.length) {
  console.error(
    "No frames found. Either:\n" +
      "  1. Save .bunny-export.json in repo root (see .bunny-export.json.example), or\n" +
      "  2. Open bunny-draw.html in Chrome on this machine, then re-run this script.",
  );
  process.exit(1);
}

const js = meshToModule(payload.frames, payload.frameMs, payload.build);
fs.writeFileSync(outPath, js, "utf8");
fs.writeFileSync(
  exportJson,
  JSON.stringify(
    { build: payload.build, frameMs: payload.frameMs, frames: payload.frames },
    null,
    2,
  ),
);

console.log(
  `Wrote ${outPath} and .bunny-export.json\n` +
    `  ${payload.frames.length} frame(s) · ${payload.frames[0][0].length}×${payload.frames[0].length} · ${payload.frameMs}ms · ${payload.source}`,
);
