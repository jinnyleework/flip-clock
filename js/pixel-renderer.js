export function renderMesh(container, rows) {
  const cols = rows[0].length;

  container.classList.add("pixel-canvas--mesh");
  container.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  container.style.gridTemplateRows = `repeat(${rows.length}, 1fr)`;
  container.style.aspectRatio = `${cols} / ${rows.length}`;

  const fragment = document.createDocumentFragment();

  for (const row of rows) {
    for (const cell of row) {
      const pixel = document.createElement("span");
      pixel.className = "pixel-canvas__cell";
      if (cell === "1") pixel.classList.add("is-on");
      else if (cell === "2") {
        pixel.classList.add("is-on", "is-eye");
      }
      fragment.appendChild(pixel);
    }
  }

  container.replaceChildren(fragment);
}

export function renderColorArt(container, rows, palette) {
  const cols = rows[0].length;

  container.classList.add("pixel-canvas--color");
  container.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  container.style.gridTemplateRows = `repeat(${rows.length}, 1fr)`;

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
