// Cars, motorcycle, bicycle, tractor and boat with arcade physics.
import * as THREE from 'three';
import { VEHICLES, HALF } from '../data.js';
import { clamp, damp } from '../util.js';
import { Character } from './characters.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.25, ...o });
const dark = mat(0x1b1d20, { roughness: 0.9, metalness: 0 });
const chrome = mat(0xc8ccd2, { metalness: 0.8, roughness: 0.3 });
const glass = mat(0x9fc8e8, { transparent: true, opacity: 0.45, roughness: 0.1 });

function buildModel(def) {
  const g = new THREE.Group(), wheels = [], front = [];
  const paint = mat(def.color ?? 0x2a9d8f);
  const box = (m, w, h, d, x, y, z, rx = 0) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o;
  };
  const wheel = (r, t, x, z, steer) => {
    const pivot = new THREE.Group(), spin = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(r - t / 2, t / 2, 8, 16), dark);
    tyre.rotation.y = Math.PI / 2; tyre.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.35, t * 0.8, 8), chrome);
    hub.rotation.z = Math.PI / 2;
    spin.add(tyre, hub);
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(t * 0.3, r * 1.6, 0.05), chrome); s.rotation.x = i * Math.PI / 3; spin.add(s); }
    pivot.add(spin); pivot.position.set(x, r, z); g.add(pivot);
    wheels.push({ spin, r }); if (steer) front.push(pivot);
  };
  let seat;
  if (def.type === 'car') {
    box(paint, 2, 0.55, 4.2, 0, 0.72, 0);
    box(paint, 1.9, 0.18, 1.3, 0, 1.06, 1.35, 0.06);
    box(glass, 1.75, 0.6, 0.08, 0, 1.3, 0.62, -0.4);
    for (const s of [-0.93, 0.93]) box(paint, 0.14, 0.35, 1.9, s, 1.1, -0.35);
    box(paint, 1.9, 0.35, 0.9, 0, 1.12, -1.6);
    box(dark, 1.9, 0.2, 0.3, 0, 0.55, 2.15); box(dark, 1.9, 0.2, 0.3, 0, 0.55, -2.15);
    for (const s of [-0.65, 0.65]) { box(mat(0xfff6c0, { emissive: 0xffe9a0, emissiveIntensity: 0.6 }), 0.35, 0.18, 0.05, s, 0.8, 2.12); box(mat(0xaa1111, { emissive: 0x880000 }), 0.35, 0.18, 0.05, s, 0.8, -2.12); }
    for (const x of [-1, 1]) { wheel(0.45, 0.28, x, 1.4, true); wheel(0.45, 0.28, x, -1.4, false); }
    seat = [-0.4, 0.45, -0.45];
  } else if (def.type === 'tractor') {
    box(paint, 1.1, 0.8, 1.9, 0, 1.15, 0.7);
    box(paint, 1.8, 0.35, 1.5, 0, 1.15, -0.8);
    box(dark, 0.14, 1.1, 0.14, 0.35, 2, 1.1);
    for (const x of [-0.8, 0.8]) for (const z of [-0.2, -1.5]) box(dark, 0.09, 1.7, 0.09, x, 2.15, z);
    box(paint, 1.9, 0.12, 1.6, 0, 3, -0.85);
    for (const x of [-1.15, 1.15]) { wheel(0.95, 0.45, x, -0.9, false); wheel(0.5, 0.25, x * 0.8, 1.45, true); }
    seat = [0, 1.15, -0.9];
  } else if (def.type === 'boat') {
    const hull = new THREE.Shape([[-1.2, -2.4], [1.2, -2.4], [1.3, 0.8], [0, 3], [-1.3, 0.8]].map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(hull, { depth: 0.6, bevelEnabled: false });
    geo.rotateX(Math.PI / 2);
    const h = new THREE.Mesh(geo, paint); h.position.y = 0.55; h.castShadow = true; g.add(h);
    box(mat(0x9a6b42), 2.1, 0.06, 3.6, 0, 0.56, -0.5);
    for (const x of [-1.18, 1.18]) box(mat(0x1d4e89), 0.14, 0.3, 3.2, x, 0.7, -0.7);
    box(glass, 1.6, 0.45, 0.07, 0, 1, 0.7, -0.35);
    box(dark, 0.45, 0.8, 0.45, 0, 0.6, -2.55);
    seat = [0, 0.3, -0.9];
  } else {
    const moto = def.type === 'moto';
    wheel(moto ? 0.45 : 0.48, moto ? 0.2 : 0.08, 0, 0.85, true);
    wheel(moto ? 0.45 : 0.48, moto ? 0.24 : 0.08, 0, -0.85, false);
    if (moto) {
      box(paint, 0.45, 0.35, 1, 0, 0.85, 0.15); box(dark, 0.35, 0.18, 0.8, 0, 0.95, -0.55); box(chrome, 0.5, 0.3, 0.6, 0, 0.55, 0);
      box(paint, 0.3, 0.12, 0.6, 0, 0.95, -1); box(chrome, 0.1, 0.12, 1.1, 0.25, 0.5, -0.6);
    } else {
      box(paint, 0.07, 0.07, 1.1, 0, 0.92, 0.05); box(paint, 0.07, 0.07, 0.95, 0, 0.68, 0.2, -0.55); box(paint, 0.07, 0.6, 0.07, 0, 0.72, -0.38);
      box(dark, 0.18, 0.08, 0.36, 0, 1.06, -0.4);
    }
    box(chrome, 0.07, 0.75, 0.07, 0, 0.85, 0.72, -0.3);
    box(dark, 0.75, 0.07, 0.07, 0, 1.22, 0.62);
    seat = [0, moto ? 0.32 : 0.42, -0.4];
  }
  return { group: g, wheels, front, seat };
}

export class Vehicles {
  constructor(game) {
    this.game = game;
    this.list = Object.entries(VEHICLES).map(([id, def]) => {
      const m = buildModel(def);
      game.scene.add(m.group);
      return { id, def, ...m, speed: 0, yaw: 0, steer: 0, driver: null, group: m.group };
    });
  }

  reset(state) {
    for (const v of this.list) {
      const saved = state.vehicles[v.id];
      const [x, z, yaw] = saved?.x !== undefined ? [saved.x, saved.z, saved.yaw] : v.def.at;
      v.yaw = yaw; v.speed = 0;
      v.group.position.set(x, this.groundY(v, x, z, 20), z);
      v.group.rotation.set(0, yaw, 0);
    }
  }

  owned(v) { const s = this.game.state; return v.def.free || !!s.vehicles[v.id]?.owned; }
  grant(id) { (this.game.state.vehicles[id] ||= {}).owned = true; }
  remember(v) { const p = v.group.position; Object.assign(this.game.state.vehicles[v.id] ||= {}, { x: +p.x.toFixed(2), z: +p.z.toFixed(2), yaw: +v.yaw.toFixed(2) }); }

  nearest(pos, range = 3.6) {
    let best = null, bd = range;
    for (const v of this.list) {
      const d = v.group.position.distanceTo(pos) - (v.def.type === 'boat' ? 1.8 : v.def.type === 'car' || v.def.type === 'tractor' ? 0.8 : 0);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  groundY(v, x, z, y) {
    const { terrain, colliders } = this.game;
    if (v.def.type === 'boat') return Math.max(0, terrain.water(x, z)) - 0.1;
    return Math.max(terrain.height(x, z), colliders.floorAt(x, z, y));
  }

  enter(v) {
    const { player, input, progress, ui, audio } = this.game;
    if (!this.owned(v)) {
      const need = v.def.unlock ? ` Complete “${this.game.missions.def(v.def.unlock).title}” to unlock it, or buy it at the Port Sterling garage.` : ' Buy it at the Port Sterling garage.';
      ui.toast(`${v.def.name} is locked.${need}`, 'warn');
      return;
    }
    player.vehicle = v; v.driver = true; player.climb = null; player.swimming = false; player.crouch = false;
    const m = player.model;
    m.lock = 0; m.body.rotation.x = 0; m.body.position.set(0, 0, 0); m.body.scale.y = 1;
    m.play('Sit_Chair_Idle');
    v.group.add(m.group);
    m.group.position.set(...v.seat); m.group.rotation.set(0, 0, 0);
    this.game.rig.yaw = v.yaw;
    input.pressed.delete('KeyF');
    progress.achieve('wheels');
    if (v.def.type === 'boat') progress.achieve('sailor');
    audio.click();
  }

  /** Find a safe spot beside the vehicle and put the player there. */
  exit() {
    const { player, terrain, colliders, ui } = this.game;
    const v = player.vehicle;
    if (!v) return;
    if (Math.abs(v.speed) > 6) { ui.toast('Slow down before getting out', 'warn'); return; }
    const p = v.group.position;
    let spot = null;
    for (const r of v.def.type === 'boat' ? [2.8, 4, 5.5] : [2.2, 3.2]) {
      for (const a of [-Math.PI / 2, Math.PI / 2, Math.PI, 0, -Math.PI / 4, Math.PI / 4]) {
        const x = p.x + Math.sin(v.yaw + a) * r, z = p.z + Math.cos(v.yaw + a) * r;
        const y = Math.max(terrain.height(x, z), colliders.floorAt(x, z, p.y + 1.6, 0.6));
        const dry = terrain.water(x, z) - y < 1;
        const test = new THREE.Vector3(x, y, z);
        if (!colliders.resolve(test, 0.4, 1.8) && dry && Math.abs(y - p.y) < 3) { spot = test; break; }
      }
      if (spot) break;
    }
    spot ||= new THREE.Vector3(p.x + Math.cos(v.yaw) * 2.4, p.y, p.z - Math.sin(v.yaw) * 2.4);   // jump overboard
    player.vehicle = null; v.driver = null; v.speed = 0;
    this.game.scene.add(player.model.group);
    player.model.play('Idle');
    player.place(spot.x, spot.y, spot.z, v.yaw);
    this.remember(v);
    this.game.save();
  }

  update(dt) {
    const { input, player, terrain, colliders, survival } = this.game;
    const v = player.vehicle;
    for (const o of this.list) {
      if (o.def.type === 'boat') {   // bob on the waves
        o.group.position.y = this.groundY(o, o.group.position.x, o.group.position.z, 0) + Math.sin(performance.now() / 600) * 0.05;
      }
    }
    if (!v) return;
    const d = v.def, boat = d.type === 'boat', p = v.group.position;
    const gas = (input.down('KeyW', 'ArrowUp') ? 1 : 0) - (input.down('KeyS', 'ArrowDown') ? 1 : 0);
    const turn = (input.down('KeyA', 'ArrowLeft') ? 1 : 0) - (input.down('KeyD', 'ArrowRight') ? 1 : 0);
    const brake = input.down('Space');
    if (gas > 0) v.speed += d.acc * dt * (v.speed < 0 ? 2.2 : 1);
    else if (gas < 0) v.speed -= d.acc * dt * (v.speed > 0 ? 2.2 : 0.6);
    else v.speed = damp(v.speed, 0, boat ? 0.5 : 0.7, dt);
    if (brake) v.speed = damp(v.speed, 0, boat ? 1.8 : 4, dt);
    const boost = d.type === 'bicycle' && input.down('ShiftLeft') && this.game.state.stats.stamina > 1 ? 1.35 : 1;
    if (boost > 1 && gas > 0) survival.spend(8 * dt);
    v.speed = clamp(v.speed, -d.max * 0.3, d.max * boost);
    v.steer = damp(v.steer, turn, 8, dt);
    v.yaw += v.steer * d.turn * dt * clamp(v.speed / 7, -1, 1) / (1 + Math.abs(v.speed) / 45);
    if (input.hit('KeyH')) this.game.audio.horn();

    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    const nx = clamp(p.x + fx * v.speed * dt, -HALF + 10, HALF - 10), nz = clamp(p.z + fz * v.speed * dt, -HALF + 10, HALF - 10);
    const len = boat ? 2.8 : d.type === 'car' || d.type === 'tractor' ? 2 : 1;
    const ax = nx + fx * len * Math.sign(v.speed), az = nz + fz * len * Math.sign(v.speed);
    let stop = false;
    if (boat) stop = terrain.water(ax, az) - terrain.height(ax, az) < 0.35;
    else {
      const wet = terrain.water(ax, az) - this.groundY(v, ax, az, p.y) > 0.9;
      const climbTooSteep = this.groundY(v, ax, az, p.y) - p.y > len * 0.9;
      stop = wet || climbTooSteep;
    }
    if (stop) v.speed *= -0.2;
    else {
      const next = new THREE.Vector3(nx, p.y, nz);
      // test the nose and body so long vehicles do not clip into walls
      const nose = new THREE.Vector3(nx + fx * (len - 0.6), p.y, nz + fz * (len - 0.6));
      const before = nose.clone();
      const hitBody = colliders.resolve(next, d.type === 'car' || d.type === 'tractor' || boat ? 1.1 : 0.5, 1.6, 0.6);
      const hitNose = colliders.resolve(nose, 0.8, 1.6, 0.6);
      if (hitNose) next.add(nose.sub(before));
      this.game.missions.barrier(next);
      p.x = next.x; p.z = next.z;
      if (hitBody || hitNose) {
        if (Math.abs(v.speed) > 14) survival.damage((Math.abs(v.speed) - 14) * 0.7, 'a crash');
        v.speed *= 1 - 3 * dt - 0.05;
      }
    }
    p.y = damp(p.y, this.groundY(v, p.x, p.z, p.y), boat ? 6 : 16, dt);

    // tilt with the ground, lean on two wheels
    const front = this.groundY(v, p.x + fx * 1.2, p.z + fz * 1.2, p.y), back = this.groundY(v, p.x - fx * 1.2, p.z - fz * 1.2, p.y);
    const pitch = boat ? -v.speed * 0.006 : -Math.atan2(front - back, 2.4);
    const lean = d.type === 'moto' || d.type === 'bicycle' ? -v.steer * clamp(v.speed / 20, -0.45, 0.45) : boat ? -v.steer * 0.12 : 0;
    v.group.rotation.set(0, v.yaw, 0);
    v.group.rotateX(clamp(pitch, -0.6, 0.6)); v.group.rotateZ(lean);
    for (const w of v.wheels) w.spin.rotation.x += (v.speed / w.r) * dt;
    for (const f of v.front) f.rotation.y = v.steer * 0.45;
    player.pos.set(...v.seat);
    player.model.update(dt);
  }
}
