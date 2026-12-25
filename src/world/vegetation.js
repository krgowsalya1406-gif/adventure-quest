// Instanced trees, rocks, bushes and grass, grouped into cells that are hidden beyond draw distance.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF, PLACES } from '../data.js';
import { rng, polyDist, dist2d, noise } from '../util.js';
import { ROADS, RIVER, RIVER_W, CAVE } from './terrain.js';

function part(geo, color, x = 0, y = 0, z = 0, rx = 0, rz = 0, ry = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z);
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}

function prototypes() {
  const Cyl = (a, b, h, s = 6) => new THREE.CylinderGeometry(a, b, h, s, 1);
  const Cone = (r, h) => new THREE.ConeGeometry(r, h, 7);
  const Ball = (r) => new THREE.IcosahedronGeometry(r, 0);
  const palm = [part(Cyl(0.16, 0.3, 6), 0x8a6a45, 0, 3, 0)];
  for (let i = 0; i < 7; i++) {
    const frond = new THREE.ConeGeometry(0.5, 3.4, 3);
    frond.scale(1, 1, 0.15); frond.rotateZ(-Math.PI / 2 - 0.35); frond.translate(1.6, 0, 0);
    palm.push(part(frond, 0x3f9a3a, 0, 6.1, 0, 0, 0, i * 0.9));
  }
  return {
    pine: mergeGeometries([part(Cyl(0.18, 0.3, 2), 0x5c4030, 0, 1, 0), part(Cone(2.1, 3), 0x1f5c38, 0, 3, 0), part(Cone(1.6, 2.6), 0x2a6e42, 0, 4.5, 0), part(Cone(1.05, 2.2), 0x34804c, 0, 5.9, 0)]),
    oak: mergeGeometries([part(Cyl(0.22, 0.35, 2.6), 0x6b4a32, 0, 1.3, 0), part(Ball(1.8), 0x4d8a2e, 0, 3.8, 0), part(Ball(1.3), 0x5d9c36, 1.1, 3.2, 0.4), part(Ball(1.2), 0x437a28, -1, 3.3, -0.5)]),
    jungle: mergeGeometries([part(Cyl(0.3, 0.55, 7), 0x5a4330, 0, 3.5, 0), part(Ball(2.8), 0x1f7a35, 0, 7.6, 0), part(Ball(1.9), 0x2e9444, 2, 6.6, 0.6), part(Ball(1.7), 0x176428, -1.8, 6.8, -1), part(Cyl(0.04, 0.04, 4), 0x3a7a30, 1.3, 4.6, 1)]),
    palm: mergeGeometries(palm),
    bush: mergeGeometries([part(Ball(0.7), 0x3f7d2c, 0, 0.4, 0), part(Ball(0.5), 0x4f9038, 0.55, 0.3, 0.2), part(Ball(0.45), 0x356a26, -0.5, 0.25, -0.2)]),
    rock: mergeGeometries([part(Ball(1), 0x8d877f, 0, 0.3, 0)]),
  };
}

function blockedSpot(x, z) {
  for (const k of ['village', 'farm', 'temple', 'ruins']) if (dist2d(x, z, PLACES[k].x, PLACES[k].z) < (k === 'village' ? 74 : PLACES[k].r - 4)) return true;
  if (x > 248 && x < 414 && z > -125 && z < 45) return true;
  if (Math.abs(x - CAVE.x) < 34 && z < CAVE.mouth + 16 && z > CAVE.cz - CAVE.r - 10) return true;
  if (dist2d(x, z, -205, -298) < 16 || dist2d(x, z, -52, 402) < 8 || dist2d(x, z, -40, 550) < 11) return true;
  if (polyDist(RIVER, x, z).d < RIVER_W + 5) return true;
  return ROADS.some((r) => polyDist(r, x, z).d < 6.5);
}

export function buildVegetation(scene, terrain, colliders) {
  const protos = prototypes();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  const r = rng(2024);
  const cells = new Map();
  const trees = [];
  const put = (type, x, z, s, solidR) => {
    const y = terrain.height(x, z) - 0.1;
    const key = `${type}|${Math.floor(x / 150)}|${Math.floor(z / 150)}`;
    if (!cells.has(key)) cells.set(key, []);
    const item = { type, x, y, z, s, rot: r() * 6.28, key, index: cells.get(key).length };
    cells.get(key).push(item);
    if (solidR) item.collider = colliders.circle(x, z, solidR * s, y - 1, y + (type === 'rock' ? 0.9 * s : 5 * s), { item, noCamera: type !== 'rock' });
    if (solidR) trees.push(item);
  };

  for (let i = 0; i < 9000; i++) {
    const x = (r() * 2 - 1) * (HALF - 10), z = (r() * 2 - 1) * (HALF - 10);
    const h = terrain.height(x, z);
    if (h < 0.6 || h > 55 || blockedSpot(x, z) || terrain.water(x, z) > -100) continue;
    const forest = dist2d(x, z, PLACES.forest.x, PLACES.forest.z) < 160;
    const jungle = dist2d(x, z, PLACES.jungle.x, PLACES.jungle.z) < 155;
    const slope = Math.abs(terrain.height(x + 2, z) - h) + Math.abs(terrain.height(x, z + 2) - h);
    const s = 0.75 + r() * 0.6;
    if (z > 362) { if (h < 3.5 && r() < 0.3) put('palm', x, z, s, 0.3); }
    else if (jungle) { const k = r(); if (k < 0.55) put('jungle', x, z, s, 0.5); else if (k < 0.7) put('palm', x, z, s, 0.3); else put('bush', x, z, s * 1.4, 0); }
    else if (forest) { const k = r(); if (k < 0.6) put('pine', x, z, s, 0.35); else if (k < 0.82) put('oak', x, z, s, 0.4); else put('bush', x, z, s, 0); }
    else if (slope > 1.6 || z < -300) { if (r() < 0.5) put(r() < 0.55 ? 'rock' : 'pine', x, z, s, 0.8 * (r() < 0.5 ? 0.6 : 1)); }
    else if (noise(x * 0.02, z * 0.02) > 0.15 && r() < 0.45) put(r() < 0.6 ? 'oak' : 'pine', x, z, s, 0.38);
    else if (r() < 0.07) put(r() < 0.4 ? 'rock' : 'bush', x, z, s, 0);
  }
  for (let i = 0; i < 25; i++) { const a = r() * 6.28, d = 10 + r() * 18; put('palm', -40 + Math.cos(a) * d, 548 + Math.sin(a) * d, 0.8 + r() * 0.3, 0.3); }
  // a few garden trees so the village feels lived in
  for (const [x, z] of [[-44, 44], [44, 44], [-10, 92], [12, -14], [-14, 2], [44, -26], [-44, 68], [42, 84], [-10, -72], [62, 50]]) put('oak', x, z, 0.9 + r() * 0.3, 0.4);

  const meshes = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), byKey = new Map();
  for (const [key, list] of cells) {
    const [type, cx, cz] = key.split('|');
    const mesh = new THREE.InstancedMesh(protos[type], mat, list.length);
    list.forEach((t, i) => mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromAxisAngle(up, t.rot), new THREE.Vector3(t.s, t.s, t.s))));
    mesh.castShadow = type !== 'bush'; mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.userData = { cx: (+cx + 0.5) * 150, cz: (+cz + 0.5) * 150, small: type === 'bush' };
    scene.add(mesh); meshes.push(mesh); byKey.set(key, mesh);
  }

  // Grass tufts follow the player, so a small instance count covers the whole world.
  const blade = [];
  for (let i = 0; i < 5; i++) blade.push(part(new THREE.ConeGeometry(0.05, 0.5 + (i % 2) * 0.2, 3), i % 2 ? 0x6fae3e : 0x589432, Math.cos(i * 2.4) * 0.16, 0.22, Math.sin(i * 2.4) * 0.16, 0, (i - 2) * 0.12));
  const grass = new THREE.InstancedMesh(mergeGeometries(blade), mat, 2200);
  grass.frustumCulled = false; grass.receiveShadow = true; scene.add(grass);

  let gx = Infinity, gz = Infinity;
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    update(px, pz, viewDist) {
      for (const m of meshes) m.visible = Math.hypot(m.userData.cx - px, m.userData.cz - pz) < (m.userData.small ? viewDist * 0.5 : viewDist) + 100;
      if (Math.hypot(px - gx, pz - gz) < 8) return;
      gx = px; gz = pz;
      const side = Math.floor(Math.sqrt(grass.instanceMatrix.count)), step = 1.7;
      let n = 0;
      for (let i = 0; i < side; i++) for (let j = 0; j < side; j++, n++) {
        const wx = (Math.floor(px / step) + i - side / 2) * step, wz = (Math.floor(pz / step) + j - side / 2) * step;
        const x = wx + noise(wx * 3.7, wz * 3.1) * 1.4, z = wz + noise(wx * 2.9, wz * 4.3) * 1.4;
        const h = terrain.height(x, z);
        const bare = h < 3.3 && z > 355 || h < 0.5 || h > 40 || terrain.water(x, z) > -100 || blockedGrass(x, z);
        grass.setMatrixAt(n, bare ? hidden : m4.compose(new THREE.Vector3(x, h, z), q.setFromAxisAngle(up, wx), new THREE.Vector3(1, 0.7 + Math.abs(noise(wx, wz)), 1)));
      }
      grass.instanceMatrix.needsUpdate = true;
    },
    /** Remove a chopped tree or mined rock; it grows back next session. */
    remove(item) {
      const mesh = byKey.get(item.key);
      mesh.setMatrixAt(item.index, hidden); mesh.instanceMatrix.needsUpdate = true;
      colliders.remove(item.collider);
    },
    grass,
  };
}

function blockedGrass(x, z) {
  if (x > 248 && x < 414 && z > -125 && z < 45) return true;
  if (Math.abs(x - CAVE.x) < 26 && z < CAVE.mouth && z > CAVE.cz - CAVE.r - 3) return true;
  return ROADS.some((r) => polyDist(r, x, z).d < 4.2);
}
