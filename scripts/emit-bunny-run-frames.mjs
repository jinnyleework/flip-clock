/**
 * Writes js/art/bunny-run-frames.js from .bunny-export.json or bunny.js fallback.
 *
 * .bunny-export.json shape:
 * { "frameMs": 280, "build": "…", "frames": [["000…", …], …] }
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clockRoot = path.join(__dirname, "..");
const exportJson = path.join(clockRoot, ".bunny-export.json");
const outPath = path.join(clockRoot, "js/art/bunny-run-frames.js");

function meshToModule(frames, frameMs, build) {
  const blocks = frames
    .map(
      (rows, i) =>
        `/** Cycle ${i + 1} — ${rows[0]?.length ?? 0} × ${rows.length} */\nexport const BUNNY_RUN_FRAME_${i + 1} = [\n${rows.map((r) => `  "${r}",`).join("\n")}\n];`,
    )
    .join("\n\n");

  const names = frames.map((_, i) => `BUNNY_RUN_FRAME_${i + 1}`).join(", ");

  return `/** Committed run cycle — sync from bunny.html (Download frames .js) or .bunny-export.json */\nexport const BUNNY_RUN_BUILD = ${JSON.stringify(build)};\nexport const BUNNY_RUN_FRAME_MS = ${frameMs};\n\n${blocks}\n\nexport const BUNNY_RUN_FRAMES = [${names}];\n`;
}

let payload;

if (fs.existsSync(exportJson)) {
  payload = JSON.parse(fs.readFileSync(exportJson, "utf8"));
} else {
  const { BUNNY_MESH, BUNNY_BUILD } = await import("../js/art/bunny.js");
  const { buildRunFrames } = await import("../js/art/bunny-frames.js");
  payload = {
    build: BUNNY_BUILD,
    frameMs: 280,
    frames: buildRunFrames([BUNNY_MESH]),
  };
}

if (!payload.frames?.length) {
  console.error("No frames to emit.");
  process.exit(1);
}

const js = meshToModule(payload.frames, payload.frameMs ?? 280, payload.build ?? "unknown");
fs.writeFileSync(outPath, js, "utf8");

console.log(
  `Wrote ${outPath} (${payload.frames.length} frame(s), ${payload.frames[0][0].length}×${payload.frames[0].length})`,
);
