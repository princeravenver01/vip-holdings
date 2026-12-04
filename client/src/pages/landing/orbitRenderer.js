const TAU = Math.PI * 2;

export function getOrbitMode({ reducedMotion, documentHidden, inViewport }) {
  if (reducedMotion) return 'static';
  if (documentHidden || !inViewport) return 'paused';
  return 'active';
}

export function resizeOrbitCanvas(canvas, rawWidth, rawHeight, rawDpr = 1) {
  const width = Math.max(1, Math.floor(rawWidth));
  const height = Math.max(1, Math.floor(rawHeight));
  const dpr = Math.min(2, Math.max(1, Number.isFinite(rawDpr) ? rawDpr : 1));
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { width, height, dpr };
}

// Approximate Asia-Pacific landmass clusters (lon in deg, lat in deg)
const ASIA_PACIFIC_REGIONS = [
  // East Asia / China / Korea / Japan
  { lonMin: 100, lonMax: 122, latMin: 22, latMax: 42, step: 4.5 },
  { lonMin: 124, lonMax: 132, latMin: 33, latMax: 41, step: 3.5 },
  { lonMin: 130, lonMax: 145, latMin: 31, latMax: 44, step: 4.0 },
  // Southeast Asia
  { lonMin: 98, lonMax: 109, latMin: 8, latMax: 21, step: 4.0 },
  { lonMin: 103, lonMax: 120, latMin: -8, latMax: 6, step: 4.5 },
  { lonMin: 120, lonMax: 127, latMin: 6, latMax: 18, step: 4.0 },
  // Australia
  { lonMin: 114, lonMax: 152, latMin: -36, latMax: -14, step: 4.5 },
  // India / South Asia
  { lonMin: 72, lonMax: 88, latMin: 10, latMax: 28, step: 4.5 },
  // Siberia / North Asia
  { lonMin: 85, lonMax: 140, latMin: 46, latMax: 64, step: 5.5 },
];

const CONTINENT_DOTS = [];
for (const reg of ASIA_PACIFIC_REGIONS) {
  for (let lat = reg.latMin; lat <= reg.latMax; lat += reg.step) {
    for (let lon = reg.lonMin; lon <= reg.lonMax; lon += reg.step) {
      CONTINENT_DOTS.push({
        lon: (lon * Math.PI) / 180,
        lat: (lat * Math.PI) / 180,
      });
    }
  }
}

export function drawOrbitFrame(ctx, dimensions, state = {}) {
  if (!ctx || !dimensions) return;
  const { width, height } = dimensions;
  const time = (state.time || 0) * 0.001;
  const pointerX = state.pointer?.x || 0;
  const pointerY = state.pointer?.y || 0;
  const cx = width * 0.5 + pointerX * 8;
  const cy = height * 0.5 + pointerY * 6;
  const radius = Math.min(width, height) * 0.36;

  ctx.clearRect(0, 0, width, height);

  // Restrained green halo behind the dark glass globe
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 1.45);
  halo.addColorStop(0, 'rgba(173, 255, 0, 0.14)');
  halo.addColorStop(0.55, 'rgba(173, 255, 0, 0.04)');
  halo.addColorStop(1, 'rgba(9, 10, 9, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.45, 0, TAU);
  ctx.fill();

  // Dark glass globe body
  const sphereGrad = ctx.createRadialGradient(
    cx - radius * 0.32,
    cy - radius * 0.32,
    radius * 0.1,
    cx,
    cy,
    radius
  );
  sphereGrad.addColorStop(0, '#222621');
  sphereGrad.addColorStop(0.65, '#111311');
  sphereGrad.addColorStop(1, '#090A09');
  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.fill();

  // Subtle glass rim
  ctx.strokeStyle = 'rgba(245, 246, 242, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Dotted continents facing Asia-Pacific (~115°E)
  const centerLon = (115 * Math.PI) / 180 + Math.sin(time * 0.15) * 0.06;
  const centerLat = (15 * Math.PI) / 180;
  const cosLat0 = Math.cos(centerLat);
  const sinLat0 = Math.sin(centerLat);

  for (let i = 0; i < CONTINENT_DOTS.length; i += 1) {
    const { lon, lat } = CONTINENT_DOTS[i];
    const dLon = lon - centerLon;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    const cosC = sinLat0 * sinLat + cosLat0 * cosLat * Math.cos(dLon);
    if (cosC <= 0.05) continue;

    const x = cx + radius * 0.94 * cosLat * Math.sin(dLon);
    const y = cy - radius * 0.94 * (cosLat0 * sinLat - sinLat0 * cosLat * Math.cos(dLon));
    const alpha = Math.min(0.85, 0.25 + cosC * 0.6);

    ctx.beginPath();
    ctx.arc(x, y, 1.35, 0, TAU);
    ctx.fillStyle = `rgba(245, 246, 242, ${alpha})`;
    ctx.fill();
  }

  // One fine lime orbit
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.32);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.24, radius * 0.34, 0, 0, TAU);
  ctx.strokeStyle = 'rgba(173, 255, 0, 0.72)';
  ctx.lineWidth = 1.15;
  ctx.stroke();

  // Single orbital node on the lime orbit
  const nodeAngle = 0.65 + time * 0.25;
  const nx = Math.cos(nodeAngle) * radius * 1.24;
  const ny = Math.sin(nodeAngle) * radius * 0.34;
  ctx.beginPath();
  ctx.arc(nx, ny, 3.2, 0, TAU);
  ctx.fillStyle = '#ADFF00';
  ctx.fill();
  ctx.restore();
}
