import { PEN_MESH } from "./art/pen.js";
import { renderMesh } from "./pixel-renderer.js";

const RABBIT_MESH = [
  "0000000000000000",
  "0000000000000000",
  "0000110001100000",
  "0001111111110000",
  "0011111111111000",
  "0111111011111100",
  "0111111111111100",
  "0111111111111100",
  "0011111111111000",
  "0001111111110000",
  "0000111111100000",
  "0000011111000000",
  "0000001110000000",
  "0000110110000000",
  "0001100110000000",
  "0011000110000000",
  "0110000110000000",
  "1100000011000000",
  "1000000001000000",
];

document.querySelectorAll('[data-pixel-art="pen"]').forEach((el) => {
  renderMesh(el, PEN_MESH);
});

document.querySelectorAll('[data-pixel-art="rabbit"]').forEach((el) => {
  renderMesh(el, RABBIT_MESH);
});
