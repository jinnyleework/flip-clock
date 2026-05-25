/** Pixel obstacles — 0 off, 1 ink, 2 highlight, 3 carrot, 4/5 leaves, 6 carrot highlight */

export const ROCK_MESH = [
  "0011100",
  "0111110",
  "1111111",
  "1111111",
  "0111110",
  "0011100",
];

export const FLOWER_MESH = [
  "0011100",
  "0111110",
  "0111110",
  "0011100",
  "0001000",
  "0001000",
  "0110110",
];

export const CARROT_MESH = [
  "000050000",
  "000454000",
  "004555400",
  "004555400",
  "000454000",
  "000040000",
  "003333300",
  "003666300",
  "003666300",
  "000363000",
  "000363000",
  "000030000",
  "000030000",
];

export const GAME_PALETTE = {
  1: "#171717",
  2: "#ffffff",
  3: "#d9732b",
  4: "#1f7a43",
  5: "#62cf4f",
  6: "#f3bf59",
};

export const PALETTE_RAIN = {
  1: "#3d3d3d",
  2: "#8a8a8a",
  3: "#d9732b",
  4: "#1f7a43",
  5: "#62cf4f",
  6: "#f3bf59",
};

export const PALETTE_SNOW = {
  1: "#5a5a5a",
  2: "#ffffff",
  3: "#d9732b",
  4: "#1f7a43",
  5: "#62cf4f",
  6: "#f3bf59",
};

export const PALETTE_THUNDER = {
  1: "#e8e8e8",
  2: "#b0b0b0",
  3: "#d9732b",
  4: "#1f7a43",
  5: "#62cf4f",
  6: "#f3bf59",
};

/** Rain — mushroom + puddle */
export const MUSHROOM_MESH = [
  "00100",
  "01110",
  "11111",
  "01110",
  "00100",
];

export const PUDDLE_MESH = [
  "000000000",
  "001111100",
  "011111110",
  "001111100",
];

/** Snow — snowball + snowman */
export const SNOWBALL_MESH = [
  "00100",
  "01110",
  "11111",
  "01110",
  "00100",
];

export const SNOWMAN_MESH = [
  "0011100",
  "0111110",
  "0011100",
  "0001000",
  "0110110",
  "0001000",
];

/** Thunder — fallen log + jagged rock */
export const LOG_MESH = [
  "000111000",
  "111111110",
  "111111110",
  "011111100",
  "0011100",
];

export const BOULDER_MESH = [
  "0001100",
  "0111110",
  "1111111",
  "1111111",
  "0111110",
  "0011100",
];

/** Per-weather obstacle pools — weights are relative. */
export const WEATHER_SPAWN = {
  sunny: {
    palette: GAME_PALETTE,
    carrotChance: 0.18,
    pool: [
      { type: "flower", mesh: FLOWER_MESH, weight: 1 },
      { type: "rock", mesh: ROCK_MESH, weight: 0.55 },
    ],
  },
  rain: {
    palette: PALETTE_RAIN,
    carrotChance: 0.14,
    pool: [
      { type: "mushroom", mesh: MUSHROOM_MESH, weight: 1 },
      { type: "puddle", mesh: PUDDLE_MESH, weight: 0.85 },
    ],
  },
  snow: {
    palette: PALETTE_SNOW,
    carrotChance: 0.12,
    pool: [
      { type: "snowman", mesh: SNOWMAN_MESH, weight: 1 },
      { type: "snowball", mesh: SNOWBALL_MESH, weight: 0.9 },
    ],
  },
  thunder: {
    palette: PALETTE_THUNDER,
    carrotChance: 0.1,
    pool: [
      { type: "log", mesh: LOG_MESH, weight: 1 },
      { type: "boulder", mesh: BOULDER_MESH, weight: 0.7 },
    ],
  },
};

export function pickWeatherObstacle(weatherId) {
  const config = WEATHER_SPAWN[weatherId] ?? WEATHER_SPAWN.sunny;
  const total = config.pool.reduce((n, o) => n + o.weight, 0);
  let roll = Math.random() * total;
  for (const entry of config.pool) {
    roll -= entry.weight;
    if (roll <= 0) return { ...entry, palette: config.palette, carrotChance: config.carrotChance };
  }
  const last = config.pool[config.pool.length - 1];
  return { ...last, palette: config.palette, carrotChance: config.carrotChance };
}
