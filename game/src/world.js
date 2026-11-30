// World geometry: sea, islands, ports, ships and treasure, built as simple lit meshes.
function quad(out, a, b, c, d, n, col) {
  const push = (p, u, v) => out.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, col[0], col[1], col[2]);
  push(a, 0, 0); push(b, 1, 0); push(c, 1, 1);
  push(a, 0, 0); push(c, 1, 1); push(d, 0, 1);
}
function box(out, x, y, z, w, h, d, col) {
  const x0 = x - w / 2, x1 = x + w / 2, y0 = y, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
  quad(out, [x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1], [0,1,0], col);
  quad(out, [x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1], [0,0,1], col);
  quad(out, [x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0], [0,0,-1], col);
  quad(out, [x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1], [1,0,0], col);
  quad(out, [x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0], [-1,0,0], col);
}

export function buildSea() {
  const out = [];
  const N = 48, S = 900;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = -S + (2 * S * i) / N, x1 = -S + (2 * S * (i + 1)) / N;
    const z0 = -S + (2 * S * j) / N, z1 = -S + (2 * S * (j + 1)) / N;
    const shade = 0.9 + 0.1 * Math.sin(i * 1.7 + j * 2.3);
    quad(out, [x0,0,z0],[x1,0,z0],[x1,0,z1],[x0,0,z1], [0,1,0], [0.08 * shade, 0.42 * shade, 0.55 * shade]);
  }
  return out;
}

export function buildIsland(palms) {
  const out = [];
  const sand = [0.9, 0.78, 0.5], grass = [0.25, 0.55, 0.25], rock = [0.45, 0.42, 0.4];
  // stepped cone island
  for (let ring = 0; ring < 5; ring++) {
    const r0 = 26 - ring * 4.6, r1 = 26 - (ring + 1) * 4.6, y0 = ring * 2.2, y1 = (ring + 1) * 2.2;
    const col = ring < 1 ? sand : ring < 4 ? grass : rock;
    for (let s = 0; s < 10; s++) {
      const a0 = (s / 10) * Math.PI * 2, a1 = ((s + 1) / 10) * Math.PI * 2;
      quad(out,
        [Math.cos(a0) * r0, y0, Math.sin(a0) * r0], [Math.cos(a1) * r0, y0, Math.sin(a1) * r0],
        [Math.cos(a1) * r1, y1, Math.sin(a1) * r1], [Math.cos(a0) * r1, y1, Math.sin(a0) * r1],
        [Math.cos(a0), 0.5, Math.sin(a0)], col);
    }
  }
  for (const [px, pz] of palms) {
    box(out, px, 6, pz, 0.7, 7, 0.7, [0.45, 0.3, 0.15]);
    box(out, px, 12.6, pz, 7, 0.5, 2.2, [0.2, 0.6, 0.25]);
    box(out, px, 12.6, pz, 2.2, 0.5, 7, [0.22, 0.65, 0.28]);
  }
  return out;
}

export function buildPort() {
  const out = [];
  const wall = [0.92, 0.85, 0.7], roof = [0.62, 0.25, 0.16], wood = [0.5, 0.34, 0.18];
  box(out, 0, 0, 0, 30, 1.2, 10, wood); // dock
  for (const [x, z, w, h] of [[-10, -14, 10, 8], [2, -16, 12, 10], [13, -13, 9, 7]]) {
    box(out, x, 0, z, w, h, 8, wall);
    box(out, x, h, z, w + 2, 2.4, 10, roof);
  }
  box(out, -16, 0, -10, 3.4, 16, 3.4, wall); // lighthouse
  box(out, -16, 16, -10, 4.2, 2, 4.2, roof);
  box(out, -16, 18, -10, 2, 1.6, 2, [1, 0.9, 0.4]);
  for (let i = 0; i < 5; i++) box(out, -12 + i * 6, 1.2, 3, 2.2, 2.2, 2.2, [0.65, 0.45, 0.2]); // crates
  return out;
}

export function buildShip(hullColor, sailColor) {
  const out = [];
  const dark = [0.3, 0.19, 0.1];
  // hull: tapered boxes
  box(out, 0, 0.4, 0, 4.6, 2.2, 13, hullColor);
  box(out, 0, 2.2, -1, 4.0, 1.4, 10.5, hullColor);
  box(out, 0, 0.2, 6.8, 2.6, 1.8, 2.6, hullColor);
  box(out, 0, 3.4, -4.6, 3.6, 1.8, 3.2, dark); // stern castle
  box(out, 0, 3.2, 4.4, 3.2, 1.2, 2.6, dark);  // forecastle
  // masts and yards
  for (const mz of [-3.4, 0.4, 3.8]) {
    box(out, 0, 3, mz, 0.4, 11, 0.4, dark);
    box(out, 0, 12.6, mz, 7.4, 0.3, 0.3, dark);
    box(out, 0, 9.4, mz, 6.2, 0.3, 0.3, dark);
  }
  // sails live in buildSails so they can carry the sail texture
  // cannons along both sides
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    box(out, side * 2.4, 2.6, -3.6 + i * 2.2, 1.4, 0.5, 0.5, [0.12, 0.12, 0.14]);
  }
  // flag
  quad(out, [0, 13.8, 0.4], [2.6, 13.2, 0.4], [2.6, 12.4, 0.4], [0, 12.9, 0.4], [0, 0, 1], [0.75, 0.16, 0.14]);
  return out;
}

export function buildSails() {
  const out = [];
  const sail = (mz, w, y0, y1) => {
    quad(out, [-w/2, y0, mz], [w/2, y0, mz], [w/2, y1, mz], [-w/2, y1, mz], [0, 0, 1], [1, 1, 1]);
    quad(out, [-w/2, y0, mz], [0, y0, mz + 0.9], [0, y1, mz + 0.9], [-w/2, y1, mz], [0, 0, 1], [1, 1, 1]);
  };
  sail(-3.4, 6.4, 7.2, 12.4); sail(0.4, 7.2, 7.0, 12.4); sail(3.8, 5.6, 7.4, 12.4);
  return out;
}

export function buildTreasure() {
  const out = [];
  box(out, 0, 0, 0, 2.6, 1.4, 1.8, [0.5, 0.32, 0.14]);
  box(out, 0, 1.4, 0, 2.8, 0.5, 2.0, [0.62, 0.4, 0.18]);
  box(out, 0, 1.9, 0, 1.8, 0.5, 1.2, [1, 0.82, 0.25]);
  return out;
}

export function buildBall() {
  const out = [];
  box(out, 0, -0.3, 0, 0.6, 0.6, 0.6, [0.08, 0.08, 0.1]);
  return out;
}

export function buildArc() {
  // dotted trajectory: small quads laid along a parabola, rebuilt per aim in main via mesh cache keys
  const out = [];
  for (let i = 0; i < 14; i++) {
    const t = i / 13, x = t * 60, y = Math.sin(t * Math.PI) * 9 + 2;
    box(out, x, y, 0, 1.6, 0.35, 1.6, [1, 0.85, 0.3]);
  }
  return out;
}
