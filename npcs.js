// Townsfolk: wander near home, face the player when spoken to, follow during escorts.
import * as THREE from 'three';
import { NPCS } from '../data.js';
import { dampAngle, dist2d } from '../util.js';
import { Character } from './characters.js';

function label(name, role) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 96;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.shadowColor = '#000'; g.shadowBlur = 6;
  g.font = '600 34px system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(name, 160, 40);
  g.font = '24px system-ui, sans-serif'; g.fillStyle = '#ffd56a'; g.fillText(role, 160, 74);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(2.2, 0.66, 1);
  return s;
}

export class NPCs {
  constructor(game) {
    this.game = game;
    this.list = NPCS.map((def) => {
      const c = new Character(def.model, { tint: def.tint ?? 0xffffff, scale: def.scale ?? 1 });
      const tag = label(def.name, def.role);
      tag.position.y = 2.35 * (def.scale ?? 1) + 0.15;
      const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
      marker.position.y = tag.position.y + 0.7; marker.visible = false;
      c.group.add(tag, marker);
      game.scene.add(c.group);
      return { def, id: def.id, c, tag, marker, pos: c.group.position, yaw: Math.random() * 6, goal: null, wait: Math.random() * 3, talking: 0, follow: false, line: 0 };
    });
    this.reset();
  }

  reset() {
    for (const n of this.list) {
      n.follow = false; n.goal = null;
      n.def = NPCS.find((d) => d.id === n.id);   // rescued characters move home; undo that
      this.put(n, n.def.at[0], n.def.at[1]);
    }
  }
  put(n, x, z) {
    n.pos.set(x, Math.max(this.game.terrain.height(x, z), this.game.colliders.floorAt(x, z, this.game.terrain.height(x, z) + 2)), z);
  }
  get(id) { return this.list.find((n) => n.id === id); }

  nearest(pos, range = 2.8) {
    let best = null, bd = range;
    for (const n of this.list) { const d = n.pos.distanceTo(pos); if (n.c.group.visible && d < bd) { bd = d; best = n; } }
    return best;
  }

  update(dt) {
    const { player, terrain, colliders, vehicles } = this.game;
    const pp = player.vehicle ? player.vehicle.group.position : player.pos;
    const t = performance.now() / 500;
    for (const n of this.list) {
      const far = dist2d(n.pos.x, n.pos.z, pp.x, pp.z) > 110;
      n.c.group.visible = !far || n.follow;
      if (far && !n.follow) continue;
      n.tag.visible = dist2d(n.pos.x, n.pos.z, pp.x, pp.z) < 22;
      n.marker.rotation.y = t; n.marker.position.y = n.tag.position.y + 0.65 + Math.sin(t * 1.5) * 0.1;
      let speed = 0;
      n.talking = Math.max(0, n.talking - dt);
      if (n.talking > 0) n.yaw = dampAngle(n.yaw, Math.atan2(pp.x - n.pos.x, pp.z - n.pos.z), 8, dt);
      else if (n.follow) {
        const d = dist2d(n.pos.x, n.pos.z, pp.x, pp.z);
        if (d > 45) this.put(n, pp.x - 2, pp.z - 2);          // never lose an escort for good
        else if (d > 2.6) { n.yaw = dampAngle(n.yaw, Math.atan2(pp.x - n.pos.x, pp.z - n.pos.z), 10, dt); speed = d > 6 ? 8.5 : 4.5; }
      } else {
        n.wait -= dt;
        if (!n.goal && n.wait <= 0) {
          const a = Math.random() * 6.283, r = Math.random() * n.def.roam;
          n.goal = [n.def.at[0] + Math.cos(a) * r, n.def.at[1] + Math.sin(a) * r];
          n.timeout = 9;
        }
        if (n.goal) {
          n.timeout -= dt;
          if (dist2d(n.pos.x, n.pos.z, ...n.goal) < 0.4 || n.timeout < 0 || terrain.water(...n.goal) > -100) { n.goal = null; n.wait = 2 + Math.random() * 5; }
          else { n.yaw = dampAngle(n.yaw, Math.atan2(n.goal[0] - n.pos.x, n.goal[1] - n.pos.z), 6, dt); speed = 1.5; }
        }
      }
      if (speed) {
        n.pos.x += Math.sin(n.yaw) * speed * dt; n.pos.z += Math.cos(n.yaw) * speed * dt;
        colliders.resolve(n.pos, 0.35, 1.6);
        n.pos.y = Math.max(terrain.height(n.pos.x, n.pos.z), colliders.floorAt(n.pos.x, n.pos.z, n.pos.y));
      }
      n.c.group.rotation.y = n.yaw;
      if (speed > 3) n.c.play('Running_A', { speed: speed / 6 });
      else if (speed) n.c.play('Walking_A', { speed: 0.8 });
      else n.c.play(n.id === 'pip' && !n.follow && !this.game.state?.collected.pipHome ? 'Sit_Floor_Idle' : 'Idle');
      n.c.update(dt);
    }
  }
}
