// Biscuit, a stray puppy: adopt him in Willowbrook and he follows you everywhere.
import * as THREE from 'three';
import { dampAngle, dist2d } from '../util.js';

const HOME = [5, 58];

function build() {
  const g = new THREE.Group(), legs = [];
  const fur = new THREE.MeshStandardMaterial({ color: 0xd99a4e, roughness: 1, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 1 });
  const ball = (m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  ball(fur, 0, 0.45, 0, 0.2, 0.2, 0.36);
  ball(fur, 0, 0.7, 0.34, 0.19, 0.18, 0.19);
  ball(fur, 0, 0.66, 0.52, 0.09, 0.08, 0.11);
  ball(dark, 0, 0.68, 0.63, 0.04, 0.035, 0.035);
  for (const s of [-1, 1]) { ball(dark, s * 0.17, 0.74, 0.32, 0.05, 0.13, 0.08); ball(dark, s * 0.07, 0.76, 0.51, 0.025, 0.025, 0.02); }
  const tail = ball(dark, 0, 0.62, -0.38, 0.05, 0.16, 0.05);
  for (const x of [-0.11, 0.11]) for (const z of [-0.2, 0.2]) {
    const p = new THREE.Group(); p.position.set(x, 0.38, z);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.38, 5), fur); l.position.y = -0.19; l.castShadow = true;
    p.add(l); g.add(p); legs.push(p);
  }
  return { g, legs, tail };
}

export class Dog {
  constructor(game) {
    this.game = game;
    Object.assign(this, build());
    this.yaw = 0; this.phase = 0; this.t = 0; this.cool = 0;
    game.scene.add(this.g);
    this.reset();
  }

  get adopted() { return !!this.game.state?.dog; }

  reset() {
    this.cool = 0;
    const [x, z] = this.adopted ? [this.game.state.pos[0] + 1.2, this.game.state.pos[2]] : HOME;
    this.g.position.set(x, this.game.terrain.height(x, z), z);
    this.g.visible = true;
  }

  /** Can the player adopt him from where they stand? */
  near(p) { return !this.adopted && dist2d(p.x, p.z, this.g.position.x, this.g.position.z) < 2.2; }

  adopt() {
    const { state, audio, ui, progress } = this.game;
    state.dog = true;
    audio.bark();
    ui.toast('🐶 Biscuit is now your companion!', 'gold');
    progress.achieve('friend');
    this.game.save();
  }

  update(dt) {
    const { player, terrain, colliders, wildlife, audio, ui } = this.game;
    const p = this.g.position;
    this.t += dt; this.cool -= dt;
    let speed = 0;

    if (this.adopted) {
      // he rides along in vehicles
      this.g.visible = !player.vehicle;
      const pp = player.vehicle ? player.vehicle.group.position : player.pos;
      let d = dist2d(p.x, p.z, pp.x, pp.z);
      if (player.vehicle || player.climb || d > 18) {
        p.set(pp.x - Math.sin(player.yaw) * 1.5, pp.y, pp.z - Math.cos(player.yaw) * 1.5);
        d = 0;
      }
      if (d > 2.2) {
        speed = Math.min(11, (d - 1.5) * 2.5);
        this.yaw = dampAngle(this.yaw, Math.atan2(pp.x - p.x, pp.z - p.z), 10, dt);
        p.x += Math.sin(this.yaw) * speed * dt; p.z += Math.cos(this.yaw) * speed * dt;
        colliders.resolve(p, 0.25, 0.8);
      }
      // stay on the ground, a bridge or pier, or paddle on the water
      const floor = Math.max(terrain.height(p.x, p.z), colliders.floorAt(p.x, p.z, Math.max(p.y, pp.y)));
      p.y = Math.max(floor, terrain.water(p.x, p.z) - 0.4);

      if (this.cool <= 0 && !player.vehicle && wildlife.list.some((a) => a.kind === 'wolf' && !a.dead && dist2d(pp.x, pp.z, a.g.position.x, a.g.position.z) < 25)) {
        this.cool = 12;
        audio.bark();
        ui.hint('🐶 Biscuit is barking. A wolf is near!');
      }
    }

    if (speed) this.phase += dt * speed * 3.5;
    const s = speed ? Math.sin(this.phase) * 0.6 : 0;
    this.legs.forEach((l, i) => { l.rotation.x = i === 0 || i === 3 ? s : -s; });
    this.tail.rotation.z = Math.sin(this.t * 9) * 0.5;
    this.g.rotation.y = this.yaw;
  }
}
