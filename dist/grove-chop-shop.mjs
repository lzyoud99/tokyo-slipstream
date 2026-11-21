
export function findChopShop(raster, terrainAt, props, surfaces) {
  const { ROAD, PAVE, GRASS, KERB } = surfaces;
  const pad = [PAVE, GRASS, KERB];
  const w = 12, depth = 12, aim = [-225, -123];
  let best;
  for (let x = aim[0] - 155; x <= aim[0] + 155; x += 5) {
    for (let z = aim[1] - 155; z <= aim[1] + 155; z += 5) {
      const score = Math.hypot(x - aim[0], z - aim[1]) + (raster.at(x, z) === PAVE ? 0 : 16);
      if (!pad.includes(raster.at(x, z)) || score >= (best?.score ?? Infinity)) continue;
      const y = terrainAt(x, z);
      for (let i = 0; i < 8; i++) {
        const heading = i * Math.PI / 4, fx = Math.sin(heading), fz = Math.cos(heading);
        const at = (u, v) => [x + fz * u + fx * v, z - fx * u + fz * v];
        const footprint = [-6, -3, 0, 3, 6].flatMap(u => [-6, -3, 0, 3, 6].map(v => at(u, v)));
        if (!footprint.every(p => pad.includes(raster.at(...p)) && Math.abs(terrainAt(...p) - y) < .48 && !props.circle(...p, 1.15))) continue;
        let access = 0;
        for (let v = 8; v <= 22; v += 2) {
          const row = [-1.4, 0, 1.4].map(u => at(u, v));
          if (row.some(p => ![...pad, ROAD].includes(raster.at(...p)) || props.circle(...p, .45))) break;
          if (raster.at(...at(0, v)) === ROAD) { access = v; break; }
        }
        if (!access) continue;
        best = { x, z, y, heading, w, depth, at, approach: at(0, access), score };
        break;
      }
    }
  }
  return best || null;
}

export function compassHeading(project, x, z, heading) {
  const [px, py] = project(x, z);
  const [qx, qy] = project(x + Math.sin(heading), z + Math.cos(heading));
  return Math.atan2(qy - py, qx - px);
}

export function buyZoneContains(shop, x, z, w, d) {
  const dx = x - shop.x, dz = z - shop.z;
  const f = Math.sin(shop.heading), r = Math.cos(shop.heading);
  return Math.abs(dx * r - dz * f) < w / 2 && Math.abs(dx * f + dz * r) < d / 2;
}
