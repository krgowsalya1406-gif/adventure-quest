// A festive tree in Willowbrook with snow and one present per season. Shown 20 December to 6 January.
import * as THREE from 'three';
import { dist2d } from '../util.js';

const AT = [11, 54];
const FLAKES = 350;
const SPREAD = 14, HEIGHT = 11;

/** The year the current season started in, or null outside the season. */
export function season(date = new Date()) {
  const m = date.getMonth(), d = date.getDate();
  if (m === 11 && d >= 20) return date.getFullYear();
  if (m === 0 && d <= 6) return date.getFullYear() - 1;
  return null;
}

export class Christmas {
  constructor(game) {
    this.game = game;
    this.year = season();
    if (this.year === null) return;
    const [x, z] = AT, y = game.terrain.height(x, z);
    const g = new THREE.Group();
    const mesh = (geo, color, px, py, pz, glow = false) => {
      const mat = glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true });
      const o = new THREE.Mesh(geo, mat);
      o.position.set(px, py, pz); g.add(o); return o;
    };
    mesh(new THREE.CylinderGeometry(0.25, 0.3, 1, 8), 0x6b4428, 0, 0.5, 0);
    // three tiers: [radius, height, centre]
    for (const [r, h, cy] of [[1.7, 2, 1.9], [1.3, 1.8, 3], [0.9, 1.6, 4]]) mesh(new THREE.ConeGeometry(r, h, 10), 0x1f7a3a, 0, cy, 0).castShadow = true;
    mesh(new THREE.OctahedronGeometry(0.32), 0xffd23f, 0, 5.05, 0, true);
    const colors = [0xff3b30, 0xffd23f, 0x4dabf7, 0xff7ad9];
    this.lights = [];
    for (let i = 0; i < 26; i++) {
      const t = i / 26, a = i * 2.4, r = 1.55 * (1 - t) + 0.25;
      this.lights.push(mesh(new THREE.IcosahedronGeometry(0.1, 0), colors[i % 4], Math.cos(a) * r, 1.2 + t * 3.4, Math.sin(a) * r, true));
    }
    mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), 0xd63a2f, -1.5, 0.28, 0.9);
    mesh(new THREE.BoxGeometry(0.74, 0.57, 0.16), 0xffd23f, -1.5, 0.29, 0.9);
    g.position.set(x, y, z);
    game.scene.add(g);
    game.colliders.circle(x, z, 0.9, y, y + 4);

    const pts = new Float32Array(FLAKES * 3);
    for (let i = 0; i < FLAKES; i++) pts.set([(Math.random() * 2 - 1) * SPREAD, Math.random() * HEIGHT, (Math.random() * 2 - 1) * SPREAD], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12 }));
    this.snow.position.set(x, y, z);
    this.snow.frustumCulled = false;
    game.scene.add(this.snow);
    this.t = 0;
  }

  near(p) {
    return this.year !== null && this.game.state.gift !== this.year && dist2d(p.x, p.z, ...AT) < 2.8;
  }

  open() {
    const { state, progress, ui, audio } = this.game;
    state.gift = this.year;
    progress.addCoins(100);
    audio.fanfare();
    ui.toast('🎁 Merry Christmas! You found 100 coins', 'gold');
    this.game.save();
  }

  update(dt) {
    if (this.year === null) return;
    this.t += dt;
    const a = this.snow.geometry.attributes.position, v = a.array;
    for (let i = 1; i < v.length; i += 3) v[i] = v[i] < 0 ? HEIGHT : v[i] - dt * 1.2;
    a.needsUpdate = true;
    this.lights.forEach((l, i) => l.scale.setScalar(1 + Math.sin(this.t * 4 + i) * 0.3));
  }
}
