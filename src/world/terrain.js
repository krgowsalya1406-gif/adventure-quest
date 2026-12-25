// Heightfield terrain: one analytic height function, sampled into a grid used by both
// rendering and physics so feet and wheels always match what is drawn.
import * as THREE from 'three';
import { HALF, WORLD, PLACES } from '../data.js';
import { clamp, lerp, smooth, noise, fbm, polyDist, canvasTex, speckle } from '../util.js';

export const RES = 3;                       // metres per grid cell
const N = WORLD / RES + 1;

export const RIVER = [[122, -316], [142, -230], [138, -110], [156, -20], [146, 36], [160, 110], [128, 220], [150, 330], [160, 470]];
export const RIVER_W = 11;
export const riverLevel = (z) => lerp(3.0, 0, clamp((z + 300) / 660, 0, 1));

export const ROADS = [
  [[0, 40], [0, -20], [0, -90], [-20, -170], [-45, -260], [-60, -325], [-60, -345]],          // north: cave
  [[0, 40], [60, 36], [130, 36], [166, 36], [220, 30], [262, 24]],                             // east: city
  [[0, 40], [-60, 30], [-150, -18], [-230, -50], [-310, -68]],                                 // west: forest
  [[-150, -18], [-230, -110], [-310, -180], [-390, -225]],                                     // ironworks
  [[0, 40], [0, 130], [8, 230], [20, 320], [18, 385]],                                         // south: beach
  [[0, 130], [-55, 140], [-105, 150]],                                                         // farm
  [[-105, 150], [-180, 205], [-250, 250], [-305, 275]],                                        // jungle
  [[262, 24], [320, 24], [380, 24]], [[262, -40], [320, -40], [380, -40]], [[262, -100], [320, -100], [380, -100]],
  [[262, 24], [262, -40], [262, -100]], [[320, 24], [320, -40], [320, -100]], [[380, 24], [380, -40], [380, -100]],
];

// Flat building pads: [x, z, radius, blend, height]
const PADS = [
  [0, 40, 88, 30, 5], [296, -40, 75, 30, 5], [352, -40, 75, 30, 5], [-105, 150, 42, 20, 5],
  [-320, 290, 36, 20, 7], [-390, -240, 50, 24, 7], [262, 24, 20, 20, 5], [-205, -300, 22, 26, 14],
];

/** Cave footprint in world coordinates: a corridor then a round chamber. */
export const CAVE = { floor: 9, x: -60, mouth: -355, neck: -425, cz: -445, r: 24, hw: 7 };

function rawHeight(x, z) {
  let h = 5 + fbm(x * 0.012, z * 0.012) * 3.2;
  // wooded hills
  const forest = 1 - smooth(90, 190, Math.hypot(x - PLACES.forest.x, z - PLACES.forest.z));
  const jungle = 1 - smooth(90, 190, Math.hypot(x - PLACES.jungle.x, z - PLACES.jungle.z));
  h += (forest + jungle) * (fbm(x * 0.025 + 9, z * 0.025) * 5 + 1);
  // northern mountains and the rim of the world
  const m = smooth(-285, -470, z);
  h += m * (34 + Math.abs(fbm(x * 0.009, z * 0.009)) * 85 + noise(x * 0.05, z * 0.05) * 4);
  h += smooth(455, 585, Math.abs(x)) * (26 + fbm(x * 0.02, z * 0.02) * 16) * (1 - smooth(300, 400, z));
  return h;
}

function heightFn(x, z) {
  let h = rawHeight(x, z);
  for (const [px, pz, r, b, ph] of PADS) {
    const d = Math.hypot(x - px, z - pz);
    if (d < r + b) h = lerp(ph, h, smooth(r, r + b, d));
  }
  // roads cut a gentle shelf through hills
  let rd = Infinity, rh = 0;
  for (const road of ROADS) {
    const p = polyDist(road, x, z);
    if (p.d < rd) {
      const a = road[p.seg], b = road[p.seg + 1];
      const nodeH = (q) => clamp(rawHeight(q[0], q[1]), 4.6, q[1] < -300 ? 9 : 8);
      rd = p.d; rh = lerp(nodeH(a), nodeH(b), p.t);
    }
  }
  if (rd < 18) h = lerp(rh, h, smooth(5, 18, rd));
  // the cave floor is carved level; meshes in structures.js roof it over
  const c = CAVE;
  const cd = Math.min(
    Math.max(Math.abs(x - c.x) - (c.hw + 3), z - (c.mouth + 4), (c.cz - c.r) - z),
    Math.hypot(x - c.x, z - c.cz) - (c.r + 3));
  if (cd < 14) h = lerp(c.floor, h, smooth(0, 14, cd));
  // coastline
  const shore = smooth(345, 415, z);
  if (shore > 0) h = lerp(h, Math.max(-14, (424 - z) * 0.075 + noise(x * 0.04, z * 0.04) * 0.3), shore);
  // river channel
  if (z > -325 && z < 455) {
    const d = polyDist(RIVER, x, z).d;
    if (d < RIVER_W + 16) {
      const lvl = riverLevel(z);
      const bed = lvl - 0.3 - 2.6 * Math.max(0, 1 - (d / RIVER_W) ** 2);
      const bank = d < RIVER_W ? bed : lerp(lvl - 0.3, h, smooth(RIVER_W, RIVER_W + 16, d));
      h = Math.min(h, bank);
    }
  }
  // secret island
  const i = PLACES.isle;
  const id = Math.hypot(x - i.x, z - i.z);
  if (id < 58) h = Math.max(h, lerp(3.4 + noise(x * 0.1, z * 0.1) * 0.5, -10, smooth(22, 58, id)));
  return h;
}

export class Terrain {
  constructor() {
    this.grid = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.grid[j * N + i] = heightFn(i * RES - HALF, j * RES - HALF);
  }
  /** Matches the mesh triangulation exactly. */
  height(x, z) {
    const fx = clamp((x + HALF) / RES, 0, N - 1.001), fz = clamp((z + HALF) / RES, 0, N - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, g = this.grid;
    const a = g[j * N + i], b = g[j * N + i + 1], c = g[(j + 1) * N + i], d = g[(j + 1) * N + i + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  /** Water surface height at a point, or -Infinity if dry land. */
  water(x, z) {
    const h = this.height(x, z);
    if (z > -322 && z < 440 && polyDist(RIVER, x, z).d < RIVER_W + 3) {
      const l = riverLevel(z);
      if (h < l) return l;
    }
    return h < 0 && z > 340 ? 0 : -Infinity;
  }

  color(x, z, h, slope, out) {
    const set = (r, g, b) => out.setRGB(r, g, b, THREE.SRGBColorSpace);
    const n = noise(x * 0.08, z * 0.08) * 0.04 + noise(x * 0.02, z * 0.02) * 0.05;
    set(0.36 + n, 0.55 + n, 0.22);
    const jd = Math.hypot(x - PLACES.jungle.x, z - PLACES.jungle.z), fd = Math.hypot(x - PLACES.forest.x, z - PLACES.forest.z);
    if (fd < 160) set(0.26 + n, 0.42 + n, 0.18);
    if (jd < 160) set(0.18 + n, 0.43 + n, 0.16);
    if (Math.abs(x - 320) < 90 && Math.abs(z + 40) < 85) set(0.52 + n, 0.52 + n, 0.5);
    if (z > 362 && h < 3.2) set(0.86 + n, 0.76 + n, 0.52);
    if (h < 0.2) set(0.55, 0.52, 0.38);
    if (slope > 0.75 || (z < -340 && h > 16)) set(0.47 + n, 0.43 + n, 0.39 + n);
    if (h > 62 + noise(x * 0.05, z * 0.05) * 8) set(0.93, 0.95, 0.98);
    const c = CAVE;
    if (Math.abs(x - c.x) < 24 && z < c.mouth && z > c.cz - c.r - 3) set(0.27, 0.24, 0.22);
    return out;
  }

  build(scene) {
    const detail = canvasTex(256, (g, s) => speckle(g, s, '#d8d8d8', 0.22, 5000), 1);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detail, roughness: 0.97 });
    const chunk = 40, col = new THREE.Color();
    this.chunks = [];
    for (let cj = 0; cj < N - 1; cj += chunk) {
      for (let ci = 0; ci < N - 1; ci += chunk) {
        const pos = [], clr = [], nor = [], uv = [], idx = [];
        const row = chunk + 1;
        for (let j = 0; j <= chunk; j++) {
          for (let i = 0; i <= chunk; i++) {
            const x = (ci + i) * RES - HALF, z = (cj + j) * RES - HALF, h = this.height(x, z);
            const nx = this.height(x - RES, z) - this.height(x + RES, z), nz = this.height(x, z - RES) - this.height(x, z + RES);
            const len = Math.hypot(nx, 2 * RES, nz);
            pos.push(x, h, z); nor.push(nx / len, (2 * RES) / len, nz / len); uv.push(x / 9, z / 9);
            this.color(x, z, h, Math.hypot(nx, nz) / (2 * RES), col);
            clr.push(col.r, col.g, col.b);
          }
        }
        for (let j = 0; j < chunk; j++) {
          for (let i = 0; i < chunk; i++) {
            const a = j * row + i;
            idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
          }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.receiveShadow = true;
        scene.add(mesh);
      }
    }
    this.buildWater(scene);
    this.buildRoads(scene);
  }

  buildWater(scene) {
    const ripple = canvasTex(256, (g, s) => {
      g.fillStyle = '#9fd0e8'; g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % s, y = (i * 53) % s;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 5, x + 22, y); g.stroke();
      }
    });
    this.waterTex = ripple;
    const mat = new THREE.MeshStandardMaterial({ color: 0x2b86b8, map: ripple, transparent: true, opacity: 0.82, roughness: 0.12, metalness: 0.25 });
    // ocean (south of the coast only, so it never shows through inland dips)
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(2600, 800), mat);
    ocean.rotation.x = -Math.PI / 2; ocean.position.set(0, 0, 740);
    const t = ocean.geometry.attributes.uv;
    for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * 110, t.getY(i) * 34);
    scene.add(ocean);
    const pos = [], uv = [], idx = [];
    let v = 0, run = 0;
    for (let s = 0; s < RIVER.length - 1; s++) {
      const [ax, az] = RIVER[s], [bx, bz] = RIVER[s + 1];
      const len = Math.hypot(bx - ax, bz - az), steps = Math.ceil(len / 8);
      for (let k = s ? 1 : 0; k <= steps; k++) {
        const x = lerp(ax, bx, k / steps), z = lerp(az, bz, k / steps);
        const nx = -(bz - az) / len, nz = (bx - ax) / len, w = RIVER_W + 1.5, y = Math.max(0.02, riverLevel(z));
        pos.push(x + nx * w, y, z + nz * w, x - nx * w, y, z - nz * w);
        run += len / steps;
        uv.push(0, run / 12, 2, run / 12);
        if (v) idx.push(v - 2, v - 1, v, v - 1, v + 1, v);
        v += 2;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const riverMat = mat.clone(); riverMat.side = THREE.DoubleSide;
    scene.add(new THREE.Mesh(geo, riverMat));
  }

  buildRoads(scene) {
    const asphalt = canvasTex(128, (g, s) => {
      speckle(g, s, '#4a4c50', 0.18, 1500);
      g.fillStyle = '#e8d27a'; g.fillRect(s / 2 - 2, 10, 4, s / 2);
      g.fillStyle = '#ddd'; g.fillRect(3, 0, 3, s); g.fillRect(s - 6, 0, 3, s);
    });
    const dirt = canvasTex(128, (g, s) => speckle(g, s, '#a4825a', 0.12, 1600));
    const mats = [asphalt, dirt].map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    ROADS.forEach((road, ri) => {
      const paved = ri === 1 || ri >= 7 || ri === 0;
      const w = paved ? 3.6 : 2.4;
      const pos = [], uv = [], idx = [];
      let v = 0, run = ri * 0.37;
      for (let s = 0; s < road.length - 1; s++) {
        const [ax, az] = road[s], [bx, bz] = road[s + 1];
        const len = Math.hypot(bx - ax, bz - az), steps = Math.ceil(len / 2);
        const nx = -(bz - az) / len, nz = (bx - ax) / len;
        for (let k = 0; k <= steps; k++) {
          const x = lerp(ax, bx, k / steps), z = lerp(az, bz, k / steps);
          if (k) run += len / steps;
          if (Math.abs(x - 146) < 27 && Math.abs(z - 36) < 6) { v = 0; continue; }   // the bridge deck covers this gap
          for (const [off, u] of [[-w, 0], [0, 0.5], [w, 1]]) {
            const px = x + nx * off, pz = z + nz * off;
            pos.push(px, this.height(px, pz) + 0.09 + ri * 0.002, pz); uv.push(u, run / 7);
          }
          const n = pos.length / 3;
          if (v) for (const q of [0, 1]) { const a = n - 6 + q, b = n - 3 + q; idx.push(a, a + 1, b, a + 1, b + 1, b); }
          v = 1;
        }
        v = 0;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mats[paved ? 0 : 1]);
      mesh.receiveShadow = true;
      scene.add(mesh);
    });
  }
}
