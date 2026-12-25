// Every built thing: village, city, farm, bridge, pier, cave, temple, ruins, waterfall.
// Static geometry is batched per material so the whole world costs only a few dozen draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, canvasTex, speckle } from '../util.js';
import { CAVE, riverLevel } from './terrain.js';

function textures() {
  const brick = canvasTex(128, (g, s) => {
    speckle(g, s, '#d9d2c4', 0.15, 900);
    g.strokeStyle = 'rgba(90,70,60,.35)'; g.lineWidth = 2;
    for (let y = 0; y < s; y += 16) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
      for (let x = (y / 16) % 2 ? 0 : 16; x < s; x += 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); }
    }
  });
  const tile = canvasTex(128, (g, s) => {
    speckle(g, s, '#c9c9c9', 0.12, 700);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
    for (let y = 0; y < s; y += 21) for (let x = (y / 21) % 2 ? -10 : 0; x < s; x += 20) { g.beginPath(); g.arc(x + 10, y + 8, 11, 0, Math.PI); g.stroke(); }
  });
  const wood = canvasTex(128, (g, s) => {
    speckle(g, s, '#c8a176', 0.2, 900);
    g.fillStyle = 'rgba(60,35,15,.45)';
    for (let x = 0; x < s; x += 24) g.fillRect(x, 0, 2, s);
  });
  const rock = canvasTex(256, (g, s) => speckle(g, s, '#8a847c', 0.35, 4000, 11));
  const glass = (lit) => canvasTex(64, (g, s) => {
    g.fillStyle = lit ? '#000' : '#8c93a0'; g.fillRect(0, 0, s, s);
    g.fillStyle = lit ? '#ffd27a' : '#2b3f58'; g.fillRect(12, 10, 40, 40);
    g.fillStyle = lit ? '#000' : '#cfd6df'; g.fillRect(30, 10, 4, 40); g.fillRect(12, 28, 40, 3);
  });
  return { brick, tile, wood, rock, glass };
}

class Builder {
  constructor(mats) { this.mats = mats; this.buckets = new Map(); }
  add(geo, mat, x, y, z, ry = 0, rx = 0, rz = 0) {
    geo.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
    geo.translate(x, y, z);
    const key = `${mat}|${Math.floor(x / 250)}|${Math.floor(z / 250)}`;
    if (!this.buckets.has(key)) this.buckets.set(key, []);
    this.buckets.get(key).push(geo.index ? geo.toNonIndexed() : geo);
  }
  /** Box whose texture repeats every `tex` metres. y is the bottom face. */
  box(mat, x, y, z, w, h, d, ry = 0, tex = 3, rx = 0, rz = 0) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * dims[f][0] / tex, uv.getY(i) * dims[f][1] / tex);
    }
    this.add(geo, mat, x, y + h / 2, z, ry, rx, rz);
  }
  cyl(mat, x, y, z, r0, r1, h, seg = 10, ry = 0, rx = 0, rz = 0) {
    this.add(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y + h / 2, z, ry, rx, rz);
  }
  rock(mat, x, y, z, sx, sy, sz, seed = 1) {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const p = geo.attributes.position, r = rng(seed), seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
      if (!seen.has(k)) seen.set(k, 0.8 + r() * 0.45);
      const s = seen.get(k);
      p.setXYZ(i, p.getX(i) * sx * s, p.getY(i) * sy * s, p.getZ(i) * sz * s);
    }
    geo.computeVertexNormals();
    this.add(geo, mat, x, y, z, r() * 6);
  }
  build(scene) {
    for (const [key, list] of this.buckets) {
      const mesh = new THREE.Mesh(mergeGeometries(list), this.mats[key.split('|')[0]]);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
}

export function buildStructures(scene, terrain, colliders) {
  const tx = textures();
  const std = (color, map, o = {}) => new THREE.MeshStandardMaterial({ color, map, roughness: 0.9, ...o });
  const windowMat = std(0xffffff, tx.glass(false), { emissiveMap: tx.glass(true), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.35 });
  const lampMat = std(0xfff0c0, null, { emissive: 0xffc860, emissiveIntensity: 0 });
  const mats = {
    cream: std(0xf4e7c9, tx.brick), terracotta: std(0xe0987a, tx.brick), sage: std(0xb9cfae, tx.brick), sky: std(0xaecbe0, tx.brick),
    white: std(0xf0f0ee, tx.brick), slate: std(0x8d9aa8, tx.brick), brickred: std(0xb5604a, tx.brick),
    roofred: std(0xb4432f, tx.tile), roofblue: std(0x3d5a80, tx.tile), roofbrown: std(0x7a4b32, tx.tile),
    wood: std(0xffffff, tx.wood), darkwood: std(0x8a6a50, tx.wood), rock: std(0xa49c92, tx.rock, { flatShading: true }),
    stone: std(0xd5cbb4, tx.brick), moss: std(0x8fa27a, tx.brick), metal: std(0x6c7178, null, { metalness: 0.6, roughness: 0.45 }),
    rust: std(0x8f5436, tx.rock), concrete: std(0xbdbdb8, tx.rock), hay: std(0xd9b44a, tx.wood), water: std(0x6cc4ea, null, { transparent: true, opacity: 0.8, roughness: 0.1 }),
    window: windowMat, lamp: lampMat,
  };
  const b = new Builder(mats);
  const H = (x, z) => terrain.height(x, z);
  const solid = (x, z, w, d, y0, y1, ry = 0, extra) => colliders.box(x, z, w, d, y0, y1, ry, extra);
  const climbs = [];
  const lamps = [];

  // Rotated offset helper: local (lx,lz) of a structure at (x,z,ry) to world.
  const at = (x, z, ry, lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];

  function house(x, z, w, d, h, ry, wall, roof) {
    const y = H(x, z) - 0.2;
    b.box(wall, x, y, z, w, h, d, ry);
    const rise = d * 0.34, slope = Math.hypot(d / 2 + 0.5, rise), ang = Math.atan2(rise, d / 2 + 0.5);
    for (const s of [-1, 1]) {
      const [px, pz] = at(x, z, ry, 0, s * (d / 4 + 0.22));
      b.box(roof, px, y + h + rise / 2 - 0.15, pz, w + 0.8, 0.22, slope, ry, 2, s * ang, 0);
    }
    for (const s of [-1, 1]) {   // gable ends
      const shape = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rise)]);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false });
      geo.translate(0, 0, -0.1);
      const [px, pz] = at(x, z, ry, s * (w / 2 - 0.12), 0);
      b.add(geo, wall, px, y + h, pz, ry + Math.PI / 2);
    }
    const [dx, dz] = at(x, z, ry, 0, d / 2 + 0.05);
    b.box('darkwood', dx, y, dz, 1.3, 2.3, 0.14, ry, 2);
    for (const lx of [-w / 3, w / 3]) for (const s of [1, -1]) {
      const [wx, wz] = at(x, z, ry, lx, s * (d / 2 + 0.04));
      b.box('window', wx, y + 1.2, wz, 1.2, 1.2, 0.08, ry, 1.2);
    }
    const [cx, cz] = at(x, z, ry, w / 3, -d / 5);
    b.box('brickred', cx, y + h, cz, 0.7, rise + 0.6, 0.7, ry);
    solid(x, z, w, d, y, y + h + rise * 0.6, ry);
  }

  function tower(x, z, w, d, floors, wall) {
    const y = H(x, z) - 0.2, fh = 3.4, h = floors * fh;
    b.box(wall, x, y, z, w, h, d);
    for (let f = 0; f < floors; f++) {
      for (let i = -w / 2 + 2; i <= w / 2 - 1.5; i += 3) for (const s of [-1, 1]) b.box('window', x + i, y + f * fh + 1, z + s * (d / 2 + 0.03), 1.8, 1.8, 0.08, 0, 1.8);
      for (let i = -d / 2 + 2; i <= d / 2 - 1.5; i += 3) for (const s of [-1, 1]) b.box('window', x + s * (w / 2 + 0.03), y + f * fh + 1, z + i, 0.08, 1.8, 1.8, 0, 1.8);
      b.box('concrete', x, y + (f + 1) * fh - 0.15, z, w + 0.3, 0.18, d + 0.3);
    }
    b.box('metal', x + w / 4, y + h, z - d / 4, 2.4, 1.2, 2.4);
    solid(x, z, w, d, y, y + h);
  }

  function lamp(x, z) {
    const y = H(x, z);
    b.cyl('metal', x, y, z, 0.09, 0.13, 4.2, 6);
    b.box('lamp', x, y + 4.1, z, 0.5, 0.45, 0.5);
    colliders.circle(x, z, 0.18, y, y + 4, { noCamera: true });
    lamps.push([x, y + 4.2, z]);
  }
  function fence(x1, z1, x2, z2) {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.max(1, Math.round(len / 2.5)), ry = Math.atan2(x2 - x1, z2 - z1);
    for (let i = 0; i <= n; i++) {
      const x = x1 + (x2 - x1) * i / n, z = z1 + (z2 - z1) * i / n;
      b.box('darkwood', x, H(x, z), z, 0.18, 1.1, 0.18);
      if (i < n) {
        const mx = x + (x2 - x1) / n / 2, mz = z + (z2 - z1) / n / 2;
        for (const hy of [0.45, 0.85]) b.box('wood', mx, H(mx, mz) + hy, mz, 0.08, 0.12, len / n, ry);
        solid(mx, mz, 0.2, len / n, H(mx, mz), H(mx, mz) + 0.95, ry, { noCamera: true });
      }
    }
  }
  function ladder(x, z, y0, y1, facing) {
    const [sx, sz] = [Math.cos(facing), -Math.sin(facing)];
    for (const s of [-0.45, 0.45]) b.box('darkwood', x + sx * s, y0, z + sz * s, 0.12, y1 - y0 + 1, 0.12, facing);
    for (let y = y0 + 0.4; y < y1 + 0.2; y += 0.45) b.box('wood', x, y, z, 0.9, 0.08, 0.08, facing);
    climbs.push({ x, z, y0, y1, facing });   // facing = direction from wall towards the climber
  }

  // ------------------------------------------------ village
  house(-18, 52, 9, 7, 3.6, Math.PI / 2 + 0.1, 'cream', 'roofred');      // shop
  house(32, 62, 8, 7, 3.4, -Math.PI / 2, 'slate', 'roofbrown');          // smithy
  house(-32, 80, 8, 6, 3.4, 2.3, 'sage', 'roofbrown');
  house(22, 88, 9, 7, 3.6, -2.6, 'sky', 'roofred');
  house(-34, 24, 10, 7, 3.8, 1.2, 'terracotta', 'roofblue');
  house(34, -2, 9, 7, 3.4, -1.0, 'cream', 'roofblue');
  house(-30, -12, 8, 7, 3.4, 0.8, 'white', 'roofred');
  house(16, -34, 9, 7, 3.6, -1.57, 'sage', 'roofred');
  house(-18, -48, 9, 6, 3.4, 1.57, 'terracotta', 'roofbrown');
  house(52, 20, 8, 6, 3.4, 0, 'white', 'roofbrown');
  house(-52, 56, 8, 6, 3.4, 1.9, 'sky', 'roofred');
  // market stall
  b.box('wood', -12, H(-12, 44), 44, 1.4, 1, 3.4);
  for (const dz of [-1.7, 1.7]) b.cyl('darkwood', -12, H(-12, 44), 44 + dz, 0.08, 0.08, 2.8, 6);
  b.box('roofred', -11.8, H(-12, 44) + 2.8, 44, 2.4, 0.14, 4, 0, 1, 0, 0.18);
  solid(-12, 44, 1.4, 3.4, H(-12, 44), H(-12, 44) + 1);
  // well
  { const x = 0, z = 48 - 3, y = H(x, z);
    b.cyl('stone', x, y, z, 1.6, 1.7, 0.9, 14); b.cyl('water', x, y + 0.82, z, 1.35, 1.35, 0.1, 14);
    for (const s of [-1.3, 1.3]) b.box('darkwood', x + s, y, z, 0.2, 2.6, 0.2);
    b.box('roofbrown', x, y + 2.6, z, 3.4, 0.2, 2.2);
    colliders.circle(x, z, 1.75, y, y + 1); }
  // windmill
  const windmill = new THREE.Group();
  { const x = 58, z = 74, y = H(x, z);
    b.cyl('white', x, y - 0.2, z, 2.6, 3.6, 11, 12); b.cyl('roofred', x, y + 10.8, z, 0.1, 3, 2.6, 12);
    colliders.circle(x, z, 3.5, y, y + 11);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6, 0.1), mats.wood);
      blade.position.set(-Math.sin(i * Math.PI / 2) * 3.2, Math.cos(i * Math.PI / 2) * 3.2, 0);
      blade.rotation.z = i * Math.PI / 2; blade.castShadow = true; windmill.add(blade);
    }
    windmill.position.set(x, y + 9, z - 3.3); scene.add(windmill); }
  // lookout tower with ladder
  { const x = -48, z = -2, y = H(x, z);
    for (const dx of [-1.8, 1.8]) for (const dz of [-1.8, 1.8]) { b.box('darkwood', x + dx, y, z + dz, 0.35, 8, 0.35); colliders.circle(x + dx, z + dz, 0.25, y, y + 7.6); }
    b.box('wood', x, y + 8, z, 4.6, 0.3, 4.6); solid(x, z, 4.6, 4.6, y + 8, y + 8.3);
    for (const [dx, dz, w, d] of [[0, -2.2, 4.6, 0.12], [-2.2, 0, 0.12, 4.6], [2.2, 0, 0.12, 4.6]]) {
      b.box('wood', x + dx, y + 8.3, z + dz, w, 1, d);
      solid(x + dx, z + dz, w, d, y + 8.3, y + 9.3, 0, { noStand: true, noCamera: true });
    }
    for (const dx of [-2, 2]) for (const dz of [-2, 2]) b.box('darkwood', x + dx, y + 8.3, z + dz, 0.2, 2.6, 0.2);
    b.cyl('roofred', x, y + 10.9, z, 0.1, 3.6, 1.8, 4, Math.PI / 4);
    ladder(x, z + 2.4, y, y + 8.3, 0); }
  fence(-58, 92, -20, 100); fence(20, 100, 62, 92); fence(-62, -30, -40, -52); fence(40, -46, 60, -18);
  for (const [x, z] of [[5, 58], [-5, 28], [5, 4], [-5, -26], [5, -56], [24, 41], [48, 31], [-24, 39], [-48, 32], [5, 92], [-5, 116]]) lamp(x, z);

  // ------------------------------------------------ city
  const walls = ['slate', 'white', 'sky', 'brickred', 'cream'];
  const r = rng(42);
  for (const [bx, bz] of [[291, -70], [350, -70], [291, -8], [350, -8]]) {
    for (const [dx, dz] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) {
      if (bx === 291 && bz === -8 && dx < 0 && dz > 0) continue;          // garage forecourt
      tower(bx + dx, bz + dz, 15 + r() * 4, 15 + r() * 4, 2 + Math.floor(r() * (bx > 300 ? 8 : 5)), walls[Math.floor(r() * 5)]);
    }
  }
  for (const x of [262, 320, 380]) for (const z of [-118, -70, -10, 42]) { lamp(x + 5.5, z); }
  house(402, -20, 10, 8, 4, -1.57, 'white', 'roofblue'); house(402, -70, 10, 8, 4, -1.57, 'terracotta', 'roofred');
  // garage
  { const x = 276, z = 4, y = H(x, z);
    for (const [dx, dz, w, d] of [[0, -4, 12, 0.5], [-6, 0, 0.5, 8], [6, 0, 0.5, 8]]) { b.box('slate', x + dx, y, z + dz, w, 4, d); solid(x + dx, z + dz, w, d, y, y + 4); }
    b.box('metal', x, y + 4, z, 13, 0.3, 9); solid(x, z, 13, 9, y + 4, y + 4.3);
    b.box('roofred', x, y + 4.3, z + 4.4, 6, 1, 0.2); }

  // ------------------------------------------------ farm
  house(-126, 168, 12, 9, 5, 2.4, 'brickred', 'roofbrown');
  house(-112, 122, 8, 6, 3.4, 0, 'cream', 'roofred');
  for (let i = 0; i < 7; i++) b.cyl('hay', -88 + (i % 3) * 2.4, H(-88, 170) + 0.1, 168 + Math.floor(i / 3) * 2.6, 0.9, 0.9, 1.6, 12, 0, 0, Math.PI / 2);
  fence(-140, 110, -90, 108); fence(-142, 112, -144, 180); fence(-140, 182, -90, 184);

  // ------------------------------------------------ bridge over the river
  { const x = 146, z = 36, deck = 5.12;            // road level on both banks
    b.box('wood', x, deck - 0.45, z, 58, 0.45, 9);
    solid(x, z, 58, 9, deck - 0.45, deck);
    for (const s of [-4.4, 4.4]) {
      b.box('stone', x, deck, z + s, 58, 1.05, 0.4);
      solid(x, z + s, 58, 0.4, deck, deck + 1.05, 0, { noCamera: true });
    }
    for (const dx of [-15, 0, 15]) b.box('stone', x + dx, riverLevel(36) - 3, z, 2, deck - riverLevel(36) + 2.6, 8);
  }
  // ------------------------------------------------ beach pier and huts
  { const top = 1.15;
    b.box('wood', 26, top - 0.3, 436, 5, 0.3, 52, 0, 2); solid(26, 436, 5, 52, top - 0.3, top);
    b.box('wood', 26, 0.55, 408, 5, 0.3, 5, 0, 2); solid(26, 408, 5, 5, 0.5, 0.85);
    for (let z = 414; z <= 460; z += 9) for (const x of [23.8, 28.2]) b.cyl('darkwood', x, -5, z, 0.25, 0.25, 6.2, 6); }
  house(2, 388, 7, 6, 3, 0.4, 'sky', 'roofbrown');
  house(48, 380, 7, 6, 3, -0.6, 'cream', 'roofred');
  for (const [x, z, c] of [[-14, 400, 'roofred'], [62, 402, 'roofblue'], [84, 396, 'roofred']]) {
    b.cyl('darkwood', x, H(x, z), z, 0.06, 0.06, 2.3, 6); b.cyl(c, x, H(x, z) + 2.2, z, 0.05, 1.7, 0.6, 10); }
  // leaning palm that marks the treasure
  b.cyl('darkwood', -56, H(-56, 402), 402, 0.22, 0.4, 6, 8, 0, 0, -0.35);
  for (let i = 0; i < 6; i++) b.box('moss', -54 + Math.cos(i) * 1.5, H(-56, 402) + 5.5, 402 + Math.sin(i) * 1.5, 3.2, 0.1, 0.8, -i, 2, 0, -0.2);
  colliders.circle(-56, 402, 0.45, H(-56, 402), H(-56, 402) + 5);
  { const y = H(-52, 402) + 0.14; for (const a of [0.78, -0.78]) b.box('roofred', -52, y, 402, 2.6, 0.06, 0.35, a); }

  // ------------------------------------------------ cave
  { const c = CAVE, y = c.floor, h = 7;
    const rockWall = (x, z, sx, sz, seed) => { b.rock('rock', x, y + 2.5, z, sx, 5.5, sz, seed); };
    let seed = 5;
    for (let z = c.mouth; z > c.neck; z -= 3.4) for (const s of [-1, 1]) rockWall(c.x + s * (c.hw + 1.4), z, 2.6, 2.9, seed++);
    for (const s of [-1, 1]) solid(c.x + s * (c.hw + 1.5), (c.mouth + c.neck) / 2, 3, c.mouth - c.neck + 4, y - 2, y + h + 3);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, px = c.x + Math.sin(a) * (c.r + 1.5), pz = c.cz + Math.cos(a) * (c.r + 1.5);
      if (Math.abs(px - c.x) < c.hw + 1 && pz > c.cz) continue;         // doorway
      rockWall(px, pz, 2.8, 2.8, seed++);
      solid(px, pz, 4.2, 3, y - 2, y + h + 3, a);
    }
    // roof: overlapping boulders form the mountain shoulder above
    for (let x = -28; x <= 28; x += 7) for (let z = c.cz - 28; z <= c.mouth - 3; z += 7) {
      const inCorr = Math.abs(x) <= 12 && z >= c.neck - 4, inRoom = Math.hypot(x, z - c.cz) <= c.r + 6;
      if (inCorr || inRoom) b.rock('rock', c.x + x, y + h + 3.2, z, 6, 3.4, 6, seed++);
    }
    solid(c.x, (c.mouth + c.neck) / 2, c.hw * 2 + 8, c.mouth - c.neck, y + h, y + h + 6, 0, { noStand: true });
    solid(c.x, c.cz, c.r * 2 + 4, c.r * 2 + 4, y + h, y + h + 6, 0, { noStand: true });
    for (const s of [-1, 1]) b.rock('rock', c.x + s * 10, y + 4, c.mouth + 1, 4, 7, 3.5, seed++);
    b.rock('rock', c.x, y + h + 2, c.mouth, 11, 3, 3.5, seed++);
    for (let i = 0; i < 26; i++) {       // stalagmites
      const a = i * 2.4, rad = 10 + (i % 5) * 2.4, px = c.x + Math.sin(a) * rad, pz = c.cz + Math.cos(a) * rad;
      if (Math.abs(px - c.x) < 5 && pz > c.cz) continue;
      if (Math.abs(px - c.x) < 7 && pz < c.cz - 6) continue;   // clear view of the mural
      b.cyl('rock', px, y - 0.2, pz, 0.02, 0.5, 1 + (i % 3), 6);
      colliders.circle(px, pz, 0.45, y, y + 1.5, { noCamera: true });
    }
    // mural with the puzzle clue
    b.box('stone', c.x, y + 0.6, c.cz - c.r + 1.6, 9, 4, 0.5);
  }

  // ------------------------------------------------ temple (puzzle)
  const temple = { stones: [], door: null, doorCollider: null };
  { const x = -320, z = 290, y = H(x, z);
    for (let i = 0; i < 4; i++) { const s = 26 - i * 5; b.box('moss', x, y + i * 2.2, z - 18, s, 2.2, s * 0.6); }
    solid(x, z - 18, 26, 15.6, y, y + 8.8);
    b.box('stone', x, y, z - 10, 6, 5, 0.6);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const px = x + s * 13, pz = z - 6 + i * 9, ph = 6 - (i === 2 ? 3 : 0);
      b.cyl('stone', px, y, pz, 0.8, 1, ph, 8); b.box('moss', px, y + ph, pz, 2.2, 0.5, 2.2); colliders.circle(px, pz, 1, y, y + ph + 0.5);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(4, 4.4, 0.5), mats.darkwood);
    door.position.set(x, y + 2.2, z - 9.6); door.castShadow = true; scene.add(door);
    temple.door = door;
    const defs = [['Dawn', 0xffb0c0, -7, 4], ['Noon', 0xffe060, 0, 9], ['Dusk', 0xff7a30, 7, 4], ['Night', 0x6070ff, 0, -1]];
    for (const [name, color, dx, dz] of defs) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x99958c, emissive: color, emissiveIntensity: 0.08, roughness: 0.7 });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 1.5, 6), mat);
      m.position.set(x + dx, y + 0.75, z + dz); m.castShadow = true; scene.add(m);
      colliders.circle(x + dx, z + dz, 0.75, y, y + 1.5, { noCamera: true });
      temple.stones.push({ name, color, x: x + dx, z: z + dz, mesh: m });
    } }

  // ------------------------------------------------ abandoned ironworks
  const warehouse = { door: null, collider: null };
  { const x = -398, z = -252, y = H(x, z);
    const wall = (dx, dz, w, d, h = 6) => { b.box('rust', x + dx, y, z + dz, w, h, d); solid(x + dx, z + dz, w, d, y, y + h); };
    wall(0, -8, 22, 0.6); wall(-11, 0, 0.6, 16); wall(11, 0, 0.6, 16, 4.5); wall(-7, 8, 8, 0.6); wall(7, 8, 8, 0.6, 5);
    b.box('metal', x - 5.5, y + 6, z, 11, 0.3, 17, 0, 3, 0, 0.04);
    const door = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 0.3), mats.metal);
    door.position.set(x, y + 2.5, z + 8); door.castShadow = true; scene.add(door);
    warehouse.door = door;
    warehouse.collider = solid(x, z + 8, 6, 0.5, y, y + 5);
    for (const [dx, dz] of [[-7, -4], [-5, -5], [6, -3]]) { b.box('darkwood', x + dx, y, z + dz, 1.6, 1.6, 1.6, 0.4); solid(x + dx, z + dz, 1.6, 1.6, y, y + 1.6, 0.4); }
    for (const [cx, cz, hh] of [[-372, -228, 16], [-412, -214, 11]]) { b.cyl('brickred', cx, H(cx, cz), cz, 1.4, 2, hh, 10); colliders.circle(cx, cz, 2, H(cx, cz), H(cx, cz) + hh); }
    for (const [hx, hz, ry] of [[-366, -258, 0.5], [-412, -235, -0.3]]) {
      b.box('concrete', hx, H(hx, hz), hz, 8, 3.2, 0.5, ry); b.box('concrete', hx + 3, H(hx + 3, hz + 2), hz + 2.5, 0.5, 2, 5, ry);
      solid(hx, hz, 8, 0.5, H(hx, hz), H(hx, hz) + 3.2, ry); } }

  // ------------------------------------------------ waterfall
  const falls = canvasTex(128, (g, s) => {
    g.fillStyle = 'rgba(150,215,245,.75)'; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(255,255,255,.8)';
    const rr = rng(9);
    for (let i = 0; i < 90; i++) g.fillRect(rr() * s, rr() * s, 2 + rr() * 2, 10 + rr() * 30);
  });
  { falls.repeat.set(2, 3);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(10, 30, 1, 1), new THREE.MeshStandardMaterial({ map: falls, transparent: true, emissive: 0x335566, side: THREE.DoubleSide }));
    sheet.position.set(122, 17, -325); sheet.rotation.x = -0.12; scene.add(sheet);
    let seed = 90;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.rock('rock', 122 + s * (10 + i * 0.6), 4 + i * 8, -330 - i, 5.5, 7, 5, seed++);
    for (let i = -1; i <= 1; i++) b.rock('rock', 122 + i * 6, 32, -335, 5, 2.6, 5, seed++);
    for (let i = 0; i < 4; i++) b.rock('rock', 122 - 7 + i * 4.6, 14, -334, 4, 17, 3, seed++);
    solid(122, -332, 30, 8, -2, 34, 0, { noStand: true }); }

  // ------------------------------------------------ Eagle's Rest climbing cliff
  { const x = -205, z = -300, y = H(x, z);
    b.box('rock', x, y - 1, z, 10, 13, 10, 0, 5); b.box('moss', x, y + 12, z, 10.4, 0.3, 10.4);
    solid(x, z, 10, 10, y - 1, y + 12.3);
    let seed = 120;
    for (const [dx, dz] of [[-5, -5], [5, -5], [-5.4, 2], [5.4, 0], [0, -5.6]]) b.rock('rock', x + dx, y + 3, z + dz, 1.8, 5, 1.8, seed++);
    ladder(x, z + 5.2, y, y + 12.3, 0); }

  // ------------------------------------------------ isle shrine
  { const x = -40, z = 552, y = H(x, z);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.cyl('white', x + Math.sin(a) * 6, y, z + Math.cos(a) * 6, 0.45, 0.55, 4.5, 8); colliders.circle(x + Math.sin(a) * 6, z + Math.cos(a) * 6, 0.55, y, y + 4.5); }
    b.cyl('roofblue', x, y + 4.5, z, 1, 7.5, 2.2, 6); }

  b.build(scene);
  return { climbs, lamps, windmill, falls, temple, warehouse, windowMat, lampMat };
}
