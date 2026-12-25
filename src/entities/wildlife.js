// Deer, rabbits, wolves, boars and birds. Wolves and boars attack; the rest flee.
import * as THREE from 'three';
import { PLACES } from '../data.js';
import { dampAngle, dist2d, rng } from '../util.js';

const KINDS = {
  deer:   { color: 0xa8713f, size: 1, speed: 8, hp: 2 },
  rabbit: { color: 0xd8cfc0, size: 0.35, speed: 6, hp: 1 },
  wolf:   { color: 0x666a72, size: 0.8, speed: 6.4, hp: 3, dmg: 11, sight: 17 },
  boar:   { color: 0x4d362a, size: 0.75, speed: 5.6, hp: 4, dmg: 14, sight: 11 },
};

function animal(kind) {
  const k = KINDS[kind], g = new THREE.Group(), legs = [];
  const mat = new THREE.MeshStandardMaterial({ color: k.color, roughness: 1, flatShading: true });
  const dk = new THREE.MeshStandardMaterial({ color: 0x241c18 });
  const ball = (m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  ball(mat, 0, 1, 0, 0.36, 0.38, 0.72);
  ball(mat, 0, kind === 'deer' ? 1.55 : 1.15, 0.72, 0.22, 0.22, 0.3);
  if (kind === 'deer') { ball(mat, 0, 1.3, 0.55, 0.14, 0.4, 0.14); for (const s of [-1, 1]) { ball(dk, s * 0.18, 1.9, 0.65, 0.03, 0.28, 0.03); ball(dk, s * 0.28, 2.05, 0.65, 0.14, 0.03, 0.03); } }
  if (kind === 'rabbit') for (const s of [-1, 1]) ball(mat, s * 0.1, 1.55, 0.65, 0.06, 0.32, 0.08);
  if (kind === 'wolf') { for (const s of [-1, 1]) ball(mat, s * 0.13, 1.4, 0.66, 0.06, 0.14, 0.06); ball(mat, 0, 1.15, -0.85, 0.1, 0.12, 0.4); for (const s of [-1, 1]) ball(new THREE.MeshBasicMaterial({ color: 0xffcc33 }), s * 0.1, 1.22, 0.99, 0.03, 0.03, 0.02); }
  if (kind === 'boar') for (const s of [-1, 1]) ball(new THREE.MeshStandardMaterial({ color: 0xeee8d8 }), s * 0.13, 1.02, 1, 0.03, 0.1, 0.03);
  ball(dk, 0, kind === 'deer' ? 1.52 : 1.1, 1.02, 0.08, 0.07, 0.07);
  for (const x of [-0.2, 0.2]) for (const z of [-0.42, 0.42]) {
    const p = new THREE.Group(); p.position.set(x, 0.85, z);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.85, 5), mat); l.position.y = -0.42; l.castShadow = true;
    p.add(l); g.add(p); legs.push(p);
  }
  g.scale.setScalar(k.size);
  return { g, legs };
}

export class Wildlife {
  constructor(game) {
    this.game = game;
    const r = rng(77);
    const groups = [['deer', PLACES.forest, 6, 120], ['deer', { x: -60, z: -180 }, 4, 70], ['rabbit', { x: 60, z: 180 }, 7, 90], ['rabbit', { x: -150, z: 80 }, 5, 60],
      ['wolf', { x: -325, z: -50 }, 4, 55], ['wolf', { x: -110, z: -280 }, 2, 35], ['boar', PLACES.jungle, 4, 80]];
    this.list = [];
    for (const [kind, c, n, spread] of groups) for (let i = 0; i < n; i++) {
      const home = [c.x + (r() * 2 - 1) * spread, c.z + (r() * 2 - 1) * spread];
      const { g, legs } = animal(kind);
      game.scene.add(g);
      this.list.push({ kind, k: KINDS[kind], g, legs, home, yaw: r() * 6, hp: KINDS[kind].hp, goal: null, cool: 0, phase: r() * 6, dead: 0, flee: 0 });
      g.position.set(home[0], game.terrain.height(...home), home[1]);
    }
    // birds circle overhead
    this.birds = [];
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.15, 0, 0, -0.15, 0.9, 0, -0.1], 3));
    wing.computeVertexNormals();
    const bm = new THREE.MeshBasicMaterial({ color: 0x2a2a30, side: THREE.DoubleSide });
    for (let i = 0; i < 18; i++) {
      const g = new THREE.Group(), a = new THREE.Mesh(wing, bm), b = new THREE.Mesh(wing, bm);
      b.scale.x = -1; g.add(a, b); game.scene.add(g);
      const c = [PLACES.beach, PLACES.village, PLACES.forest][i % 3];
      this.birds.push({ g, a, b, cx: c.x, cz: c.z, r: 20 + r() * 50, h: 22 + r() * 16, p: r() * 6, s: 0.15 + r() * 0.15 });
    }
  }

  /** Player swing: hit the closest animal in front. */
  strike(pos, yaw, power) {
    for (const a of this.list) {
      if (a.dead) continue;
      const dx = a.g.position.x - pos.x, dz = a.g.position.z - pos.z, d = Math.hypot(dx, dz);
      if (d > 2.6 || Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - yaw), Math.cos(Math.atan2(dx, dz) - yaw))) > 1.3) continue;
      a.hp -= power; a.flee = 4; this.game.audio.hurt();
      a.g.position.x += (dx / d) * 0.9; a.g.position.z += (dz / d) * 0.9;
      if (a.hp <= 0) {
        a.dead = 90; a.g.rotation.z = Math.PI / 2;
        if (a.k.dmg) { this.game.progress.addXP(25); this.game.ui.toast(`You drove off the ${a.kind} (+25 XP)`); }
      }
      return true;
    }
    return false;
  }

  update(dt) {
    const { player, terrain, colliders, survival, audio, env, safeZone } = this.game;
    const pp = player.vehicle ? player.vehicle.group.position : player.pos;
    const t = performance.now() / 1000;
    for (const b of this.birds) {
      const a = t * b.s + b.p;
      b.g.position.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(a * 3), b.cz + Math.sin(a) * b.r);
      b.g.rotation.y = -a;
      const f = Math.sin(t * 8 + b.p) * 0.6; b.a.rotation.z = f; b.b.rotation.z = -f;
      b.g.visible = !env.isNight;
    }
    for (const a of this.list) {
      const p = a.g.position, d = dist2d(p.x, p.z, pp.x, pp.z);
      a.g.visible = d < 130;
      if (a.dead) {
        a.dead -= dt;
        if (a.dead < 80) a.g.visible = false;
        if (a.dead <= 0) { a.dead = 0; a.hp = a.k.hp; a.g.rotation.z = 0; p.set(a.home[0], terrain.height(...a.home), a.home[1]); }
        continue;
      }
      if (d > 130) continue;
      a.cool -= dt; a.flee -= dt;
      let speed = 0, want = a.yaw;
      const hunting = a.k.dmg && a.flee <= 0 && !safeZone() && d < a.k.sight * (env.isNight ? 1.5 : 1) && !player.swimming && !player.climb;
      if (hunting && !player.vehicle) {
        want = Math.atan2(pp.x - p.x, pp.z - p.z);
        speed = d > 1.6 ? a.k.speed : 0;
        if (!a.howled && a.kind === 'wolf') { audio.howl(); a.howled = true; }
        if (d < 1.9 && a.cool <= 0 && Math.abs(pp.y - p.y) < 1.6) { a.cool = 1.8; survival.damage(a.k.dmg, `a ${a.kind}`); }
      } else if (a.flee > 0 || (!a.k.dmg && d < 9)) {
        want = Math.atan2(p.x - pp.x, p.z - pp.z); speed = a.k.speed;
      } else {
        a.howled = false;
        if (!a.goal || Math.random() < dt * 0.1) a.goal = [a.home[0] + Math.random() * 24 - 12, a.home[1] + Math.random() * 24 - 12];
        if (dist2d(p.x, p.z, ...a.goal) > 1) { want = Math.atan2(a.goal[0] - p.x, a.goal[1] - p.z); speed = 1.2; }
      }
      a.yaw = dampAngle(a.yaw, want, 7, dt);
      if (speed) {
        const nx = p.x + Math.sin(a.yaw) * speed * dt, nz = p.z + Math.cos(a.yaw) * speed * dt;
        if (terrain.water(nx, nz) < -100) { p.x = nx; p.z = nz; colliders.resolve(p, 0.5, 1.2); } else a.goal = null;
        p.y = terrain.height(p.x, p.z);
        a.phase += dt * speed * 2.2;
      }
      const s = speed ? Math.sin(a.phase) * 0.55 : 0;
      a.legs.forEach((l, i) => { l.rotation.x = i === 0 || i === 3 ? s : -s; });
      a.g.rotation.y = a.yaw;
    }
  }
}
