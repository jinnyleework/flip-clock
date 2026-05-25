/** Sky / particle weather for bunny-game — cycles by run distance. */

export const WEATHER_ORDER = ["sunny", "rain", "snow", "thunder"];

const WEATHER_BY_ID = {
  sunny: {
    id: "sunny",
    sky: "#ffffff",
    cloud: "#171717",
    groundA: "#e0e0e0",
    groundB: "#c8c8c8",
    ink: "#171717",
    particles: null,
  },
  rain: {
    id: "rain",
    sky: "#c9c9c9",
    cloud: "#4a4a4a",
    groundA: "#b8b8b8",
    groundB: "#a3a3a3",
    ink: "#171717",
    particles: "rain",
  },
  snow: {
    id: "snow",
    sky: "#f2f2f2",
    cloud: "#9a9a9a",
    groundA: "#e8e8e8",
    groundB: "#d6d6d6",
    ink: "#171717",
    particles: "snow",
  },
  thunder: {
    id: "thunder",
    sky: "#3d3d3d",
    cloud: "#171717",
    groundA: "#5a5a5a",
    groundB: "#484848",
    ink: "#f5f5f5",
    particles: "rain",
  },
};

export const WEATHER_START_DISTANCE = 2000;
export const WEATHER_SEGMENT = 4200;
export const WEATHER_BLEND = 500;

export function randomWeatherStartIndex() {
  return Math.floor(Math.random() * WEATHER_ORDER.length);
}

export function weatherPhase(distance, startIndex = 0) {
  const start = ((startIndex % WEATHER_ORDER.length) + WEATHER_ORDER.length) % WEATHER_ORDER.length;
  const startWeather = WEATHER_BY_ID[WEATHER_ORDER[start]];

  if (distance < WEATHER_START_DISTANCE) {
    return { from: startWeather, to: startWeather, blend: 0 };
  }

  const span = WEATHER_SEGMENT + WEATHER_BLEND;
  const t = distance - WEATHER_START_DISTANCE;
  const index = Math.floor(t / span);
  const local = t - index * span;

  const fromId = WEATHER_ORDER[(start + index) % WEATHER_ORDER.length];
  const toId = WEATHER_ORDER[(start + index + 1) % WEATHER_ORDER.length];
  const from = WEATHER_BY_ID[fromId];
  const to = WEATHER_BY_ID[toId];

  if (local < WEATHER_SEGMENT) {
    return { from, to: from, blend: 0 };
  }

  const blend = Math.min(1, (local - WEATHER_SEGMENT) / WEATHER_BLEND);
  return { from, to, blend };
}

function lerpColor(a, b, t) {
  const parse = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r},${g},${bl})`;
}

export function blendWeather(phase) {
  const { from, to, blend } = phase;
  if (blend <= 0) return { ...from };

  return {
    id: blend < 0.5 ? from.id : to.id,
    sky: lerpColor(from.sky, to.sky, blend),
    cloud: lerpColor(from.cloud, to.cloud, blend),
    groundA: lerpColor(from.groundA, to.groundA, blend),
    groundB: lerpColor(from.groundB, to.groundB, blend),
    ink: lerpColor(from.ink, to.ink, blend),
    particles: blend < 0.5 ? from.particles : to.particles,
    thunder: from.id === "thunder" || to.id === "thunder",
  };
}

export function createWeatherState() {
  return {
    drops: [],
    snow: [],
    flash: 0,
    flashUntil: 0,
    label: "sunny",
    startIndex: randomWeatherStartIndex(),
  };
}

export function tickWeather(state, weather, width, height, cell, playing, reducedMotion) {
  const kind = weather.particles;
  const targetRain = kind === "rain" ? (reducedMotion ? 40 : 90) : 0;
  const targetSnow = kind === "snow" ? (reducedMotion ? 35 : 70) : 0;

  while (state.drops.length < targetRain) {
    state.drops.push({
      x: Math.random() * width,
      y: Math.random() * height,
      len: 2 + Math.floor(Math.random() * 3),
      speed: 9 + Math.random() * 6,
    });
  }
  if (state.drops.length > targetRain) state.drops.length = targetRain;

  while (state.snow.length < targetSnow) {
    state.snow.push({
      x: Math.random() * width,
      y: Math.random() * height,
      drift: (Math.random() - 0.5) * 0.6,
      speed: 1.2 + Math.random() * 1.5,
      size: 1,
    });
  }
  if (state.snow.length > targetSnow) state.snow.length = targetSnow;

  if (!playing || reducedMotion) return;

  const now = performance.now();

  if (weather.id === "thunder" && now > state.flashUntil && Math.random() < 0.012) {
    state.flash = 0.55 + Math.random() * 0.25;
    state.flashUntil = now + 80 + Math.random() * 120;
  }

  if (state.flash > 0) state.flash *= 0.82;

  for (const d of state.drops) {
    d.y += d.speed;
    d.x -= 1.2;
    if (d.y > height + 10) {
      d.y = -10;
      d.x = Math.random() * width;
    }
    if (d.x < -10) d.x = width + 10;
  }

  for (const s of state.snow) {
    s.y += s.speed;
    s.x += s.drift;
    if (s.y > height + 8) {
      s.y = -8;
      s.x = Math.random() * width;
    }
    if (s.x < -8) s.x = width + 8;
    if (s.x > width + 8) s.x = -8;
  }

  state.label = weather.id;
}

export function drawWeatherBackdrop(ctx, opts) {
  const {
    width,
    height,
    groundY,
    distance,
    weather,
    cell,
    reducedMotion,
  } = opts;

  ctx.fillStyle = weather.sky;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = weather.cloud;
  const clouds = [
    { baseX: 0.12, y: 32, scale: 1, drift: 0.12 },
    { baseX: 0.38, y: 14, scale: 2, drift: 0.09 },
    { baseX: 0.58, y: 26, scale: 1, drift: 0.14 },
    { baseX: 0.78, y: 10, scale: 3, drift: 0.07 },
    { baseX: 0.92, y: 36, scale: 2, drift: 0.11 },
  ];

  const u = cell;
  for (const { baseX, y, scale, drift } of clouds) {
    const span = width + 80 + scale * u * 6;
    const x = ((width * baseX - distance * drift) % span) - 40;
    const sy = y;
    ctx.fillRect(x, sy, u * 2 * scale, u * scale);
    ctx.fillRect(x + u * scale, sy - u * scale, u * 3 * scale, u * scale);
    ctx.fillRect(x + u * 2 * scale, sy, u * 2 * scale, u * scale);
  }

  if (weather.id === "sunny" && !reducedMotion) {
    ctx.fillStyle = weather.cloud;
    const sunX = width * 0.82;
    const sunY = 28;
    const r = cell * 2;
    ctx.fillRect(sunX - r, sunY - r, r * 2, r * 2);
    ctx.fillRect(sunX - r * 2, sunY - cell * 0.5, cell, cell);
    ctx.fillRect(sunX + r, sunY - cell * 0.5, cell, cell);
    ctx.fillRect(sunX - cell * 0.5, sunY - r * 2, cell, cell);
    ctx.fillRect(sunX - cell * 0.5, sunY + r, cell, cell);
  }

  const top = Math.floor(groundY);
  for (let y = top; y < height; y += cell) {
    for (let x = 0; x < width; x += cell) {
      const row = Math.floor((y - top) / cell);
      const col = Math.floor(x / cell);
      ctx.fillStyle = (row + col) % 2 === 0 ? weather.groundA : weather.groundB;
      ctx.fillRect(x, y, cell, cell);
    }
  }
}

export function drawWeatherParticles(ctx, state, weather, cell) {
  if (weather.particles === "rain" && state.drops.length) {
    ctx.fillStyle = weather.id === "thunder" ? "#d0d0d0" : "#5a5a5a";
    for (const d of state.drops) {
      for (let i = 0; i < d.len; i++) {
        ctx.fillRect(
          Math.floor(d.x - i * 0.8),
          Math.floor(d.y - i * cell * 0.9),
          cell * 0.4,
          cell * 0.9,
        );
      }
    }
  }

  if (weather.particles === "snow" && state.snow.length) {
    ctx.fillStyle = "#888888";
    for (const s of state.snow) {
      ctx.fillRect(Math.floor(s.x), Math.floor(s.y), cell * 0.5, cell * 0.5);
    }
  }
}

export function drawWeatherFlash(ctx, state, width, height) {
  if (state.flash <= 0.04) return;
  ctx.fillStyle = `rgba(255, 255, 255, ${state.flash})`;
  ctx.fillRect(0, 0, width, height);
}

export function weatherLabel(phase) {
  const { to, blend } = phase;
  if (blend > 0.35) return to.id;
  return phase.from.id;
}
